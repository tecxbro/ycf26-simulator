import * as T from 'three';
import {createHallScenery} from './hall-scenery';
import {createIronWorksCafe} from './ironWorksCafe';
import {createDogpatchStreet,type DogpatchStreet} from './dogpatch-street';
import {createStreetVegetation} from './street-vegetation';
import {createStreetLife} from './streetLife';
import {canJoinStreetDesk} from './streetLifeData';
import {findNearbyStreetFoodStand} from './streetFoodActions';
import {PHOTO_BOOTH_ENABLED} from './featureFlags';
import {HALL_CAMERA_BOUNDS,HALL_LIGHTING} from './hall-layout';
import {interactWithYc580Door,streetEntranceForVenue,venueCrossing,type InteriorVenueId,type VenueId,type VenueTransition} from './venue-navigation';
import {ambientMotion} from './motion';
import {createArrivalHand} from './arrival';
import {acceptsWorldKey,advanceArrivalClock,arrivalFrame,canAcceptWorldInput,doorArmedAfterTransition,INITIAL_STREET_VIEW,isOrbitDragStarted,orbitAngles,shouldReportWorldState} from './navigation';
import {installEdgeFog} from './neighborhood/edgeFog';
import { STREET_SPAWN, STREET_DOOR, STREET_PHOTO_BOOTH, type Obstacle } from './data';
import {RouteMarkerPool} from './route-markers';
import {CameraBoom} from './camera-boom';
import {companyPosterFocusForCollapsedOrbit,fitOrbitToBounds} from './camera-framing';
import {resolveTBPNCamera} from './tbpn-camera';
import {RUNTIME_VENUES,moveInVenue,venueFloorY} from './runtime-venues';
import {prioritizeYc580Door,yc580DoorArmedAfterTransition} from './yc580-entry';
import {doorwayMarkersForPlace} from './doorway-markers';
import {createYc560Scenery} from './venues/yc560-scenery';
import {createYC580Interior,findYC580Hotspot,YC580_HOTSPOTS} from './venues/yc580';
import {ExhibitionRenderer} from './exhibition-module/renderer';
import {exhibitionLayouts,exhibitionArtwork,companyBooths,guideDestination} from './exhibition-data';
import {createProceduralAvatar} from './player-avatar';
import {createNameplate,disposeNameplate} from './nameplate';
import {acquireCompanyMerchPrint,disposeMerch,resolveCompanyMerchDesign} from './merch';
import {isPresenceVenue,type PresencePlayer} from './presence-contract';
import {animateRemotePlayers,syncRemotePlayers,type RemotePlayerVisual} from './remote-players';
import {BOOTH_APPROACH_POLICY,findNearbyBoothApproach,findOccupiedBoothApproach} from './exhibition-module/layout';
export type WorldState = { place:VenueId|'hall'; x:number; z:number; floorY?:number; nearby:string|null; fps:number; arriving:boolean; heading?:number; streetEntrance?:{x:number;z:number}; nearbyVenueId?:InteriorVenueId };
export type WorldApi = { pause:(value:boolean)=>void; acknowledgeArrival:()=>void; enter:()=>void; setTarget:(id:string|null)=>void; goToCompany:(id:string|null)=>boolean; setRemotePlayers?:(players:readonly PresencePlayer[])=>void; input:(x:number,y:number)=>void; interact:()=>void; destroy:()=>void };
export function selectionIdForExhibitionHit(target:{kind?:string;companyId:string;founderId?:string}){return `company:${target.companyId}`;}
const geo = new T.BoxGeometry(1,1,1);
export function createWorld(host:HTMLElement,onState:(s:WorldState)=>void,onPerson:(id:string)=>void,onPhotoBooth:()=>void=()=>{},onTransition:(event:VenueTransition)=>void=()=>{},onAssetError:(message:string)=>void=()=>{},onFootstep:()=>void=()=>{}):WorldApi {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.setClearColor('#d9e4df');renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  renderer.domElement.setAttribute('aria-label','Walkable 3D neighborhood. Use WASD or arrows to walk. Startup interactions require standing inside the orange circle and open the startup, its founders, and actions. Press E to interact with available activities.');
  renderer.domElement.tabIndex=0;
  host.appendChild(renderer.domElement);
  const scene=new T.Scene();scene.fog=new T.Fog('#d9e4df',55,130);
  const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const camera=new T.PerspectiveCamera(INITIAL_STREET_VIEW.fov,1,.1,180);
  const cameraBoom=new CameraBoom(),cameraFocus=new T.Vector3();
  const streetCameraBounds={x:55,minZ:-10,maxZ:9} as const;
  const cameraExhibitionTarget={companyId:'',position:new T.Vector3()};
  const hemi=new T.HemisphereLight('#fff4d9','#718578',2.6);scene.add(hemi);
  const sun=new T.DirectionalLight('#fff1ce',3.3);sun.position.set(-20,35,15);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-45,right:45,top:35,bottom:-35,far:90});sun.shadow.bias=-.0008;scene.add(sun);
  const group=new T.Group();scene.add(group);
  const remotePlayersGroup=new T.Group();scene.add(remotePlayersGroup);
  const exhibition=new ExhibitionRenderer({scene,layouts:exhibitionLayouts,artwork:exhibitionArtwork,merch:{acquireCompanyMerchPrint,disposeMerch,resolveCompanyMerchDesign}});
  const materials=new Map<string,T.MeshStandardMaterial>(); const textures:T.Texture[]=[];const geometries:T.BufferGeometry[]=[];const labelMaterials:T.MeshBasicMaterial[]=[];
  const edgeFogBindings:ReturnType<typeof installEdgeFog>[]=[];
  const streetFogBindings:ReturnType<typeof installEdgeFog>[]=[];
  const mat=(c:string)=>{if(!materials.has(c)){const material=new T.MeshStandardMaterial({color:c,roughness:.85});materials.set(c,material);edgeFogBindings.push(installEdgeFog(material));}return materials.get(c)!;};
  function box(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,color:string,shadow=false){const m=new T.Mesh(geo,mat(color));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;}
  function text(parent:T.Object3D,label:string,x:number,y:number,z:number,w:number,h:number,fg='#203e35',bg='#f4eddc',size=54){const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const ctx=c.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=fg;ctx.font=`600 ${Math.min(size,c.height*.68)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,512,c.height/2,980);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;textures.push(tx);const material=new T.MeshBasicMaterial({map:tx,side:T.FrontSide});labelMaterials.push(material);const m=new T.Mesh(new T.PlaneGeometry(w,h),material);geometries.push(m.geometry);m.position.set(x,y,z);parent.add(m);return m;}
  function arch(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,color:string){const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(-w/2,h-w/2);shape.absarc(0,h-w/2,w/2,Math.PI,0,true);shape.lineTo(w/2,0);shape.closePath();const g=new T.ShapeGeometry(shape,20);geometries.push(g);const m=new T.Mesh(g,mat(color));m.position.set(x,y,z);parent.add(m);return m;}
  function windowArch(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,trim:string){arch(parent,x,y,z,w+.25,h+.15,trim);arch(parent,x,y+.12,z+.025,w,h,'#496562');box(parent,x,y+h*.45,z+.07,.07,h*.9,.06,trim);for(let i=1;i<4;i++)box(parent,x,y+i*h/4,z+.07,w,.055,.06,trim);}
  function avatar(color:string,label:string,small=false){return createProceduralAvatar({color,label,small,
    createHead(parent,shape){const head=new T.Mesh(new T.SphereGeometry(shape.radius,shape.widthSegments,shape.heightSegments),mat('#cda985'));geometries.push(head.geometry);head.position.set(...shape.position);head.castShadow=true;parent.add(head);return head;},
    createBox(parent,position,size,partColor,shadow){return box(parent,...position,...size,partColor,shadow);},
    createLabel(parent,label,bg,shape){return text(parent,label,...shape.position,...shape.size,'#fff9ef',bg,100);},
  });}
  const player=avatar('#ed6835','YOU');scene.add(player);
  const hand=createArrivalHand();scene.add(hand.group);
  let place:VenueId='street',position={...STREET_SPAWN},obstacles:Obstacle[]=[],paused=true,nearby:string|null=null,yaw=INITIAL_STREET_VIEW.yaw,elevation=INITIAL_STREET_VIEW.elevation,zoom=INITIAL_STREET_VIEW.zoom,target:string|null=null,joy={x:0,y:0},last=0,elapsed=0,arrivalTime=0,doorArmed=true,frames=0,fps=60,report=0,raf=0,arrivalAcknowledged=false,lastArrivalActive=true;
  let routeCameraCompanyId:string|null=null;
  let stepDistance=0;
  const remotePlayerVisuals=new Map<string,RemotePlayerVisual>();
  let remotePlayerSnapshot:readonly PresencePlayer[]=[];
  function createRemoteAvatar(name:string){
    const visitor=new T.Group(),shirt='#558c83',pants='#344a45';
    box(visitor,0,1.13,0,.65,.72,.36,shirt);
    box(visitor,-.43,1.1,0,.17,.63,.2,shirt);
    box(visitor,.43,1.1,0,.17,.63,.2,shirt);
    box(visitor,0,1.63,0,.36,.36,.36,'#cda985');
    visitor.userData.legs=[-.18,.18].map(x=>{
      const leg=new T.Group();leg.position.set(x,.8,0);visitor.add(leg);
      box(leg,0,-.4,0,.22,.8,.25,pants);
      return leg;
    });
    visitor.add(createNameplate(name));
    return visitor;
  }
  function disposeRemoteAvatar(avatar:T.Object3D){
    const nameplate=avatar.getObjectByName('nameplate');
    if(nameplate instanceof T.Sprite)disposeNameplate(nameplate);
  }
  const remoteFloor=(visitor:PresencePlayer)=>venueFloorY(visitor.venueId,visitor)??0;
  function updateRemotePlayers(){
    const currentVenue=isPresenceVenue(place)?place:'street';
    syncRemotePlayers(remotePlayersGroup,remotePlayerVisuals,remotePlayerSnapshot,currentVenue,createRemoteAvatar,remoteFloor,disposeRemoteAvatar);
  }
  function setRemotePlayers(players:readonly PresencePlayer[]){remotePlayerSnapshot=players;updateRemotePlayers();}
  const venueDefinitions=RUNTIME_VENUES;
  let doorLatch={...STREET_DOOR};
  const activeInterior=()=>venueDefinitions.find(v=>v.id===place);
  camera.position.set(STREET_SPAWN.x+10,15,STREET_SPAWN.z+5);
  const keys=new Set<string>(),pickables:T.Object3D[]=[];
  function obstacle(x:number,z:number,w:number,d:number){obstacles.push({x,z,w,d});}
  function facade(x:number,w:number,h:number,color:string,style:'office'|'white'|'factory'){
    const g=new T.Group();group.add(g);g.position.set(x,0,-12);
    box(g,0,h/2,-4,w,h,8,color,true);box(g,0,.55,.04,w,1.1,.4,'#b4a38c');box(g,0,h-.3,.15,w+.5,.4,.5,style==='office'?'#5a7467':'#ded3bb');box(g,0,h-.8,.05,w,.24,.4,'#c2b096');
    const n=Math.floor(w/4.2);for(let i=0;i<n;i++){const wx=-w/2+(i+.5)*w/n;if(style==='office'){windowArch(g,wx,6,.1,1.6,3.6,'#698574');box(g,wx,3.1,.16,1.8,2.9,.15,'#668472');box(g,wx,3.1,.26,1.45,2.55,.12,'#536e67');box(g,wx,3.1,.35,.07,2.55,.04,'#a4b59f');box(g,wx,3.1,.35,1.45,.07,.04,'#a4b59f');}else{windowArch(g,wx,1.3,.15,style==='white'?2.1:2.4,h-2.8,style==='white'?'#ddd3bc':'#917964');}}
    if(style==='office'){box(g,-w/2+4,2,.5,3.8,4,1,'#b3a58b');arch(g,-w/2+4,.35,1.03,2.8,3.6,'#344840');text(g,'560',-w/2+4,3.6,1.06,1.1,.4,'#f7ead0','#344840',90);text(g,'Y  COMBINATOR',0,10.7,.42,7.5,.65,'#e9dfc9','#6e7f6a');}
    if(style==='white')text(g,'580',0,1.9,.38,1.1,.5,'#263b31','#e9e0cc',110);
  }
  function car(x:number,z:number,color:string){const g=new T.Group();group.add(g);g.position.set(x,0,z);box(g,0,.6,0,4.2,.8,1.7,color,true);box(g,-.2,1.2,0,2.1,.75,1.55,'#5d7471',true);box(g,-.2,1.65,0,2.1,.12,1.6,color);for(const wx of [-1.3,1.25])for(const wz of [-.85,.85])box(g,wx,.4,wz,.65,.65,.18,'#35423f');box(g,2.12,.7,0,.05,.2,1.3,'#eee0ad');obstacle(x,z,4.2,1.8);}
  let streetDetail:DogpatchStreet|null=null;
  let streetVegetation:ReturnType<typeof createStreetVegetation>|null=null;
  let streetLife:ReturnType<typeof createStreetLife>|null=null;
  function street(){
    streetDetail=createDogpatchStreet({onMaterial:material=>streetFogBindings.push(installEdgeFog(material)),onFacadeAssetError:onAssetError});
    group.add(streetDetail.group);obstacles.push(...streetDetail.obstacles);
    if(PHOTO_BOOTH_ENABLED){const booth=new T.Group();booth.position.set(STREET_PHOTO_BOOTH.x,0,STREET_PHOTO_BOOTH.z);booth.rotation.y=Math.PI;group.add(booth);
    box(booth,0,1.3,0,2.4,2.6,1.15,'#3c594a',true);
    box(booth,0,2.57,.59,2.15,.92,.08,'#f1e6ce',true);
    text(booth,'PHOTO',0,2.72,.64,1.8,.34,'#3c594a','#f1e6ce',58);
    text(booth,'YC DEMO DAY',0,2.43,.64,1.85,.22,'#bd5e37','#f1e6ce',38);
    const lensRing=new T.Mesh(new T.TorusGeometry(.35,.065,8,24),mat('#d8b879'));lensRing.position.set(0,1.37,.64);booth.add(lensRing);geometries.push(lensRing.geometry);
    const lensCore=new T.Mesh(new T.CircleGeometry(.27,24),mat('#273d36'));lensCore.position.set(0,1.37,.65);booth.add(lensCore);geometries.push(lensCore.geometry);
    box(booth,0,.55,.59,1.55,.12,.08,'#e2bd82');text(booth,'F26 / 20TH STREET',0,.31,.64,1.95,.2,'#f1e6ce','#3c594a',36);
    obstacle(STREET_PHOTO_BOOTH.x,STREET_PHOTO_BOOTH.z,2.4,1.35);}
    for(const x of [-44,-24,1,31,49]){box(group,x,2.5,6,.11,5,.11,'#3c5549');box(group,x+.65,4.95,6,1.4,.12,.25,'#3c5549');box(group,x+.65,4.85,6,.75,.08,.32,'#f8e9b6');}
    streetVegetation=createStreetVegetation({rosetteUrl:new URLSearchParams(location.search).get('plants')==='fallback'?undefined:'/assets/fal/street-rosette.glb',onMaterial:material=>streetFogBindings.push(installEdgeFog(material))});group.add(streetVegetation.root);
    // Preserve the pre-existing collision footprint; this change owns only artwork.
    for(const x of [-31,-3,32])obstacle(x,-8,2.5,2.2);
    car(24,4.8,'#c4c1a7');car(35,4.8,'#819c94');car(-33,4.8,'#c1a486');car(-42,-4.8,'#e1d9c0');
    streetLife=createStreetLife({parent:group,host});obstacles.push(...streetLife.obstacles);
  }
  let hallScenery:ReturnType<typeof createHallScenery>|undefined;
  let hallCafe:ReturnType<typeof createIronWorksCafe>|undefined;
  let yc560:ReturnType<typeof createYc560Scenery>|undefined;
  let yc580:ReturnType<typeof createYC580Interior>|undefined;
  function disposeVenueModules(){yc560?.root.removeFromParent();yc560?.dispose();yc560=undefined;yc580?.scene.removeFromParent();yc580?.dispose();yc580=undefined;}
  function updateSunCoverage(){
    const extended=place==='iron-works',scale=extended?HALL_LIGHTING.sunDistanceScale:1,targetZ=extended?HALL_LIGHTING.targetZ:0;
    sun.position.set(-20*scale,35*scale,targetZ+15*scale);sun.target.position.set(0,0,targetZ);sun.target.updateMatrixWorld();
    const extent=extended?HALL_LIGHTING.shadowExtent:45;
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extended?extent:35,bottom:extended?-extent:-35,far:extended?HALL_LIGHTING.shadowFar:90});
    sun.shadow.camera.updateProjectionMatrix();
  }
  function hall(){
    hallScenery=createHallScenery();group.add(hallScenery.root);obstacles.push(...hallScenery.obstacles);
    hallCafe=createIronWorksCafe();group.add(hallCafe.root);obstacles.push(...hallCafe.obstacles);
    text(group,'←  RETURN TO 20TH STREET',0,3.8,14,7,.8,'#f4ecd2','#537260',65).rotation.y=Math.PI;
  }
  const ringGeo=new T.TorusGeometry(BOOTH_APPROACH_POLICY.ringRadius,BOOTH_APPROACH_POLICY.ringTubeRadius,8,40),pinGeo=new T.OctahedronGeometry(.25);geometries.push(ringGeo,pinGeo);
  const marker=new T.Group();marker.visible=false;scene.add(marker);const ring=new T.Mesh(ringGeo,mat('#fa853d'));ring.rotation.x=Math.PI/2;marker.add(ring);const pin=new T.Mesh(pinGeo,mat('#f5803c'));pin.position.y=2.7;marker.add(pin);
  const approachMarker=new T.Group();approachMarker.visible=false;scene.add(approachMarker);const approachRing=new T.Mesh(ringGeo,ring.material);approachRing.rotation.x=Math.PI/2;approachRing.scale.setScalar(BOOTH_APPROACH_POLICY.ringScale);approachMarker.add(approachRing);
  const route=new T.Group();route.visible=false;scene.add(route);const routeMarkers=new RouteMarkerPool(route,()=>{const m=new T.Mesh(geo,mat('#eeaa55'));m.scale.set(.14,.025,.14);m.receiveShadow=true;m.rotation.y=Math.PI/4;return m;});
  const doorMarkerGroups=new Map<InteriorVenueId,T.Group>();
  for(const venue of venueDefinitions){const cue=new T.Group();cue.name=`door-marker:${venue.id}`;const cueRing=new T.Mesh(ringGeo,mat('#fa853d'));cueRing.rotation.x=Math.PI/2;cueRing.position.y=.08;cue.add(cueRing);const cuePin=new T.Mesh(pinGeo,mat('#f5803c'));cuePin.position.y=2.25;cue.add(cuePin);scene.add(cue);doorMarkerGroups.set(venue.id,cue);}
  function updateDoorwayMarkers(){const active=new Map(doorwayMarkersForPlace(place,venueDefinitions).map(cue=>[cue.venueId,cue]));for(const [venueId,group] of doorMarkerGroups){const cue=active.get(venueId);group.visible=!!cue;if(cue)group.position.set(cue.position.x,venueFloorY(place,cue.position)??0,cue.position.z);}}
  // Keep permanent player/marker resources, dispose only meshes authored by the previous place.
  const permanentResources={textures:textures.length,geometries:geometries.length,labels:labelMaterials.length};
  function rebuild(){
    cameraBoom.clear();
    disposeVenueModules();streetLife?.dispose();streetLife=null;streetDetail?.dispose();streetDetail=null;streetVegetation?.dispose();streetVegetation=null;streetFogBindings.length=0;
    hallCafe?.dispose();hallCafe=undefined;hallScenery?.dispose();hallScenery=undefined;
    while(group.children.length)group.remove(group.children[0]);
    textures.splice(permanentResources.textures).forEach(t=>t.dispose());geometries.splice(permanentResources.geometries).forEach(g=>g.dispose());labelMaterials.splice(permanentResources.labels).forEach(m=>m.dispose());
    pickables.length=0;obstacles=[];const outside=place==='street';
    hemi.color.set(outside?'#fff4d9':HALL_LIGHTING.hemisphereColor);hemi.intensity=outside?2.6:HALL_LIGHTING.hemisphereIntensity;sun.intensity=outside?3.3:HALL_LIGHTING.sunIntensity;
    renderer.toneMappingExposure=outside?1.2:HALL_LIGHTING.exposure;renderer.setClearColor(outside?'#d9e4df':'#d9e4eb');scene.fog=new T.Fog(outside?'#d9e4df':'#d9e4eb',outside?55:90,outside?130:180);updateSunCoverage();
    if(outside)street();
    else if(place==='iron-works')hall();
    else if(place==='yc-580'){yc560=createYc560Scenery({streetEntrance:streetEntranceForVenue('yc-580')});group.add(yc560.root);obstacles.push(...yc560.obstacles);}
    else if(place==='yc-560'){yc580=createYC580Interior();group.add(yc580.scene);obstacles.push(...yc580.obstacles);yc580.scene.traverse(o=>{if(o.userData.hotspotId)pickables.push(o);});}
    cameraBoom.setRoot(group);
    exhibition.update({venueId:place,...position});
    edgeFogBindings.forEach(binding=>binding.setStreet(outside));streetFogBindings.forEach(binding=>binding.setStreet(outside));
    player.position.set(position.x,venueFloorY(place,position)??0,position.z);
    updateRemotePlayers();updateDoorwayMarkers();
  }
  function destination(){return guideDestination(place,target);}
  function updateRoute(floorY:number){const booth=findNearbyBoothApproach(exhibitionLayouts.get(place)?.booths??[],position,floorY);approachMarker.visible=booth!==null;if(booth)approachMarker.position.set(booth.approach.x,booth.floorY+.2,booth.approach.z);if(target===null){route.visible=false;marker.visible=false;routeMarkers.update(position,position);return;}route.visible=true;marker.visible=true;const d=destination();if(routeMarkers.update(position,d)){
    marker.position.set(d.x,(venueFloorY(place,d)??0)+.2,d.z);
    for(const item of route.children){if(!item.visible)continue;const y=venueFloorY(place,item.position);item.visible=y!==null;item.position.y=(y??0)+.075;}
  }}
  function onVenueTransition(event:VenueTransition){
    const previous=place;
    if(event.venueId!=='street'&&!venueDefinitions.some(v=>v.id===event.venueId))return;
    if(event.venueId==='street'&&previous==='street')return;
    routeCameraCompanyId=null;
    place=event.venueId;position={...event.spawn};stepDistance=0;
    const entrance=previous==='street'?undefined:streetEntranceForVenue(previous);
    doorLatch=place==='street'?{...entrance!.approach}:{...activeInterior()!.exit};
    yaw=place==='street'?Math.atan2(entrance!.outward.x,entrance!.outward.z):0;
    // An authored arrival view, not an orbit restriction: all subsequent drag
    // input remains free. The hall's low gaze includes its crane/roof volume.
    elevation=place==='iron-works' ? .14 : .30;
    doorArmed=doorArmedAfterTransition(event.portalId)||yc580DoorArmedAfterTransition(previous,place);nearby=null;rebuild();onTransition(event);
  }
  function goToCompany(companyId:string|null):boolean{
    stepDistance=0;
    target=null;routeCameraCompanyId=null;route.visible=false;marker.visible=false;
    if(companyId===null){
      blur();place='street';position={...STREET_SPAWN};yaw=INITIAL_STREET_VIEW.yaw;elevation=INITIAL_STREET_VIEW.elevation;zoom=INITIAL_STREET_VIEW.zoom;nearby=null;doorLatch={...STREET_DOOR};doorArmed=true;player.rotation.y=0;rebuild();
      return true;
    }
    const booth=companyBooths.get(companyId),venue=booth&&venueDefinitions.find(candidate=>candidate.id===booth.venueId);
    if(!booth||!venue)return false;
    blur();routeCameraCompanyId=companyId;place=venue.id;position={...booth.approach};yaw=Math.atan2(position.x-booth.x,position.z-booth.z);elevation=place==='iron-works'?.14:.30;zoom=12;nearby=`company:${companyId}`;doorLatch={...venue.exit};doorArmed=true;player.rotation.y=Math.atan2(booth.x-position.x,booth.z-position.z);rebuild();
    return true;
  }
  function worldInputReady(){return canAcceptWorldInput(paused,arrivalFrame(arrivalTime,motionPreference.matches).active,arrivalAcknowledged);}
  function interaction(){
    if(!worldInputReady())return;
    if(nearby==='door'){
      const transition=doorArmed?interactWithYc580Door(place,position,venueDefinitions):undefined;
      if(transition)onVenueTransition(transition);
    }else if(nearby==='photo-booth')onPhotoBooth();
    else if(nearby==='street-desk')streetLife?.interact();
    else if(nearby)onPerson(nearby);
  }
  function keydown(e:KeyboardEvent){if(!acceptsWorldKey(e.target,e.key,paused))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());if(e.key.toLowerCase()==='e'&&!e.repeat)interaction();}
  const keyup=(e:KeyboardEvent)=>keys.delete(e.key.toLowerCase());const blur=()=>{keys.clear();joy={x:0,y:0};};window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);
  let drag:{x:number;y:number;startX:number;startY:number;pointer:number}|null=null;const canvas=renderer.domElement;
  function down(e:PointerEvent){if(!worldInputReady())return;canvas.focus();drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pointer:e.pointerId};canvas.setPointerCapture(e.pointerId);}
  function move(e:PointerEvent){if(!drag||!worldInputReady())return;if(isOrbitDragStarted(e.clientX-drag.startX,e.clientY-drag.startY))routeCameraCompanyId=null;const angles=orbitAngles(yaw,elevation,e.clientX-drag.x,e.clientY-drag.y);yaw=angles.yaw;elevation=angles.elevation;drag.x=e.clientX;drag.y=e.clientY;}
  function up(e:PointerEvent){
    const orbitStarted=drag!==null&&isOrbitDragStarted(e.clientX-drag.startX,e.clientY-drag.startY);
    if(orbitStarted)routeCameraCompanyId=null;
    if(drag&&!orbitStarted&&worldInputReady()){
      const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);
      const floorY=venueFloorY(place,position)??0;
      const occupiedBooth=findOccupiedBoothApproach(exhibitionLayouts.get(place)?.booths??[],position,floorY);
      for(const hit of ray.intersectObjects([...pickables,...exhibition.root.children.filter(o=>o.visible)],true)){
        let visible=true;for(let o:T.Object3D|null=hit.object;o;o=o.parent)if(!o.visible){visible=false;break;}if(!visible)continue;
        const selected=exhibition.resolveHit(hit.object,hit.instanceId),booth=selected&&companyBooths.get(selected.companyId);
        if(selected&&booth&&booth.venueId===place&&occupiedBooth?.companyId===selected.companyId){onPerson(selectionIdForExhibitionHit(selected));break;}
        if(place==='yc-560'){
          let hotspotId:string|undefined;for(let o:T.Object3D|null=hit.object;o;o=o.parent)if(o.userData.hotspotId){hotspotId=o.userData.hotspotId;break;}
          const h=YC580_HOTSPOTS.find(h=>h.id===hotspotId);
          if(h&&Math.abs(h.position.y-(venueFloorY(place,position)??0))<.5&&Math.hypot(h.position.x-position.x,h.position.z-position.z)<=h.radius){onPerson(`yc580:${h.actionId}`);break;}
        }
      }
    }
    drag=null;
  }
  const cancel=()=>drag=null;const wheel=(e:WheelEvent)=>{routeCameraCompanyId=null;zoom=T.MathUtils.clamp(zoom+e.deltaY*.01,7,18);};canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('wheel',wheel,{passive:true});
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};window.addEventListener('resize',resize);resize();rebuild();
  function loop(now:number){
    raf=requestAnimationFrame(loop);
    const rawDt=(now-last)/1000||0,dt=Math.min(rawDt,.05);last=now;elapsed+=dt;frames++;report+=dt;
    arrivalTime=advanceArrivalClock(arrivalTime,rawDt,paused);
    const arrival=arrivalFrame(arrivalTime,motionPreference.matches);
    const reportState=shouldReportWorldState(report,arrival.active,lastArrivalActive);
    const before={...position};
    hand.group.visible=arrival.visible;hand.group.position.set(STREET_SPAWN.x,arrival.handY,STREET_SPAWN.z);hand.release(arrival.release);
    const inputReady=canAcceptWorldInput(paused,arrival.active,arrivalAcknowledged);
    if(inputReady){
      let ix=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+joy.x;
      let iz=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-joy.y;
      const len=Math.hypot(ix,iz);if(len>1){ix/=len;iz/=len;}
      const speed=keys.has('shift')?7:4.5;
      const dx=(ix*Math.cos(yaw)-iz*Math.sin(yaw))*speed*dt,dz=(-ix*Math.sin(yaw)-iz*Math.cos(yaw))*speed*dt;
      const movementObstacles=[...obstacles,...exhibition.getRuntimeColliders(place,venueFloorY(place,position)??0)];
      position=moveInVenue(place,position,dx,dz,movementObstacles);
      stepDistance+=Math.hypot(position.x-before.x,position.z-before.z);
      if(stepDistance>=1.26){stepDistance%=1.26;onFootstep();}
      const floor=venueFloorY(place,position)??0;
      if(Math.hypot(dx,dz)>.001){routeCameraCompanyId=null;player.rotation.y=Math.atan2(dx,dz);player.position.y=floor+(motionPreference.matches?0:Math.sin(elapsed*15)*.045);const legs=player.userData.legs as T.Mesh[];legs[0].rotation.x=motionPreference.matches?0:Math.sin(elapsed*13)*.3;legs[1].rotation.x=-legs[0].rotation.x;}else player.position.y=floor;
    }
    if(arrival.active)player.position.y=arrival.playerY;
    player.position.x=position.x;player.position.z=position.z;
    doorArmed=doorArmed||Math.hypot(position.x-doorLatch.x,position.z-doorLatch.z)>3.8;
    const transition=venueCrossing(place,before,position,doorArmed,inputReady,venueDefinitions);
    if(transition)onVenueTransition(transition);
    // Spherical orbit: no horizontal stops, useful elevation, never below ground.
    const floorY=venueFloorY(place,position)??0;
    const focusY=(arrival.active?arrival.playerY:floorY)+1.8;
    const indoorCamera=activeInterior()?.cameraBounds??HALL_CAMERA_BOUNDS;
    const cameraBounds:import('./venue-navigation').VenueBounds=place==='street'?streetCameraBounds:indoorCamera;
    const routeBooth=routeCameraCompanyId?companyBooths.get(routeCameraCompanyId):undefined;
    const routeFocus=routeBooth?.venueId===place&&Math.abs(routeBooth.floorY-floorY)<.5?companyPosterFocusForCollapsedOrbit(routeBooth,position,cameraBounds,yaw,elevation,zoom):null;
    const cameraAnchor=routeFocus??{x:position.x,y:focusY,z:position.z};
    const radius=Math.cos(elevation)*zoom;
    const cameraTarget=new T.Vector3(cameraAnchor.x+Math.sin(yaw)*radius,Math.max(1.5,cameraAnchor.y+Math.sin(elevation)*zoom),cameraAnchor.z+Math.cos(yaw)*radius);
    const clampCamera=(v:T.Vector3)=>{v.x=T.MathUtils.clamp(v.x,cameraBounds.minX??-cameraBounds.x,cameraBounds.maxX??cameraBounds.x);v.z=T.MathUtils.clamp(v.z,cameraBounds.minZ,cameraBounds.maxZ);v.y=Math.max(floorY+.6,1.5,v.y);};
    clampCamera(cameraTarget);
    // Also recover a street view when the follow boom meets the sidewalk edge.
    fitOrbitToBounds(cameraTarget,cameraAnchor,cameraBounds,yaw);
    // Preserve the selected pitch when room/street bounds shorten the boom.
    cameraTarget.y=Math.max(floorY+.6,1.5,cameraAnchor.y+Math.hypot(cameraTarget.x-cameraAnchor.x,cameraTarget.z-cameraAnchor.z)*Math.tan(elevation));
    if(motionPreference.matches)camera.position.copy(cameraTarget);else camera.position.lerp(cameraTarget,1-Math.exp(-dt*10));
    clampCamera(camera.position);
    fitOrbitToBounds(camera.position,cameraAnchor,cameraBounds,Math.atan2(camera.position.x-cameraAnchor.x,camera.position.z-cameraAnchor.z),3.4);
    cameraFocus.set(cameraAnchor.x,cameraAnchor.y,cameraAnchor.z);
    let cameraCompany=routeFocus?routeCameraCompanyId:target;
    if(!routeFocus&&nearby?.startsWith('company:'))cameraCompany=nearby.slice(8);
    else if(!routeFocus&&nearby)cameraCompany=exhibition.proximityTargets.find(candidate=>candidate.kind==='founder'&&candidate.founderId===nearby)?.companyId??target;
    const focusBooth=companyBooths.get(cameraCompany??'');
    // Do not cut a long empty corridor through the exhibition toward a remote
    // Find goal, or toward a ground-floor booth while visiting upstairs.
    const watchBooth=focusBooth?.venueId===place&&Math.abs(focusBooth.floorY-floorY)<.5&&Math.hypot(focusBooth.approach.x-position.x,focusBooth.approach.z-position.z)<5;
    if(watchBooth){cameraExhibitionTarget.companyId=focusBooth.companyId;if(routeFocus&&routeCameraCompanyId===focusBooth.companyId)cameraExhibitionTarget.position.copy(cameraFocus);else cameraExhibitionTarget.position.set(focusBooth.x,focusBooth.floorY+1.3,focusBooth.z+focusBooth.boothDepth/2+.04);}
    cameraBoom.resolve(camera.position,cameraFocus,place==='street'?[]:exhibition.getCameraOccluders(place),watchBooth?cameraExhibitionTarget:undefined);
    if(place==='street')resolveTBPNCamera(camera.position,cameraFocus,position);
    camera.lookAt(cameraFocus);
    nearby=null;
    const nearbyVenue=place==='street'?venueDefinitions.find(v=>{const p=streetEntranceForVenue(v.id).approach;return Math.hypot(position.x-p.x,position.z-p.z)<3;}):activeInterior();
    const currentDoor=place==='street'?(nearbyVenue?streetEntranceForVenue(nearbyVenue.id).approach:undefined):nearbyVenue?.exit;
    const doorDistance=currentDoor?Math.hypot(position.x-currentDoor.x,position.z-currentDoor.z):Infinity;
    if(doorDistance<3)nearby='door';
    if(PHOTO_BOOTH_ENABLED&&place==='street'&&Math.hypot(position.x-STREET_PHOTO_BOOTH.x,position.z-STREET_PHOTO_BOOTH.z)<3.2)nearby='photo-booth';
    if(place==='street'&&canJoinStreetDesk(position))nearby='street-desk';
    if(place==='street'){const foodStand=findNearbyStreetFoodStand(position);if(foodStand)nearby=foodStand.actionId;}
    if(place!=='street'){
      const occupiedBooth=findOccupiedBoothApproach(exhibitionLayouts.get(place)?.booths??[],position,floorY);
      if(occupiedBooth&&nearby!=='door')nearby=`company:${occupiedBooth.companyId}`;
      if(place==='yc-560'){
        const hotspot=findYC580Hotspot({...position,y:floorY});
        if(hotspot)nearby=`yc580:${hotspot.actionId}`;
      }
    }
    nearby=prioritizeYc580Door(place,nearby,doorDistance);
    const motion=ambientMotion(elapsed,motionPreference.matches);pin.rotation.y=motion.rotation;pin.position.y=motion.pinY;ring.scale.setScalar(motion.ringScale);
    if(report>.12){fps=Math.round(frames/report);exhibition.update({venueId:place,...position});frames=0;report=0;updateRoute(floorY);}
    streetLife?.update(elapsed,position,!paused&&place==='street');
    animateRemotePlayers(remotePlayerVisuals,dt,elapsed,remoteFloor,motionPreference.matches);
    renderer.render(scene,camera);
    if(reportState){onState({place,x:position.x,z:position.z,floorY,heading:player.rotation.y,nearby,fps,arriving:arrival.active,streetEntrance:place==='street'?undefined:streetEntranceForVenue(place).approach,nearbyVenueId:nearby==='door'?nearbyVenue?.id:undefined});lastArrivalActive=arrival.active;}
  }raf=requestAnimationFrame(loop);
  return {
    pause(value){paused=value;blur();},acknowledgeArrival(){arrivalAcknowledged=true;},enter:interaction,setTarget(id){routeCameraCompanyId=null;target=id;},goToCompany,setRemotePlayers,input(x,y){joy=worldInputReady()?{x,y}:{x:0,y:0};},interact:interaction,
    destroy(){
      cancelAnimationFrame(raf);remotePlayerVisuals.forEach(({object})=>disposeRemoteAvatar(object));cameraBoom.clear();exhibition.dispose();disposeVenueModules();streetLife?.dispose();streetLife=null;streetDetail?.group.removeFromParent();streetDetail?.dispose();streetDetail=null;streetVegetation?.dispose();streetVegetation=null;
      hallCafe?.dispose();hallCafe=undefined;hallScenery?.root.removeFromParent();hallScenery?.dispose();hallScenery=undefined;
      window.removeEventListener('resize',resize);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('wheel',wheel);
      scene.traverse(o=>{if(o instanceof T.Mesh){if(o.geometry!==geo)o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});
      textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();canvas.remove();
    }
  };
}
