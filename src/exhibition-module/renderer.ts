import * as THREE from 'three';
import founderPortraitSource from '../public-data/founder-portraits.json';
import type { ExhibitionCameraOccluder } from '../camera-occlusion';
import { resolveFounderPortrait, type FounderPortraitIdentity } from '../founderPortrait';
import type { FounderGarmentStyle } from '../merch-types';
import { PLAYER_AVATAR_SHAPE } from '../player-avatar';
import type { BoothPlacement, ExhibitionLayout, FounderPlacement, VenueId } from './layout';
import {humanBodyObstacle} from '../human-collision';

function sameCollisionRect(a:{x:number;z:number;w:number;d:number},b:{x:number;z:number;w:number;d:number}){
  return Math.abs(a.x-b.x)<1e-8&&Math.abs(a.z-b.z)<1e-8&&Math.abs(a.w-b.w)<1e-8&&Math.abs(a.d-b.d)<1e-8;
}

function runtimeCollisionRects(layout:ExhibitionLayout){
  const booths=layout.booths.filter(booth=>Math.abs(booth.floorY-layout.floorY)<.5);
  const envelopes=booths.map(booth=>({x:booth.x,z:booth.z+booth.figureOffsetZ,w:booth.figureWidth,d:booth.figureDepth}));
  const removed=new Set<number>();
  const solids=layout.boothObstacles.filter(obstacle=>{
    const index=envelopes.findIndex((envelope,i)=>!removed.has(i)&&sameCollisionRect(obstacle,envelope));
    if(index<0)return true;
    removed.add(index);return false;
  });
  const bodies=booths.flatMap(booth=>booth.founderPlacements.filter(person=>Math.abs(person.y-layout.floorY)<.5).map(person=>humanBodyObstacle(person,Math.atan2(booth.approach.x-person.x,booth.approach.z-person.z))));
  return Object.freeze([...layout.staticObstacles,...solids,...bodies].map(obstacle=>Object.freeze({...obstacle})));
}

export type ArtworkEntry = {
  companyId: string;
  kind: 'original-typographic' | 'company-logo' | 'company-page';
  posterWorldUrl?: string;
  posterWorldWidth?: number;
  posterWorldHeight?: number;
  rollupWorldUrl?: string;
  rollupWorldWidth?: number;
  rollupWorldHeight?: number;
  posterWorldDimensions?: { width:number; height:number };
  rollupWorldDimensions?: { width:number; height:number };
  posterUrl?: string;
  rollupUrl?: string;
  sourceUrl?: string;
  reusePermission?: string;
  permissionState?: string;
  captureDate?: string;
};

export type RenderPosition = { venueId: VenueId; x: number; z: number };
export type ExhibitionProximityTarget = { kind:'company';companyId:string;venueId:VenueId;position:{x:number;y:number;z:number};approach:{x:number;z:number};floorY:number } | { kind:'founder';companyId:string;founderId?:string;venueId:VenueId;position:{x:number;y:number;z:number};approach:{x:number;z:number};floorY:number };
export type RenderStats = {
  boothCount: number;
  detailedBoothCount: number;
  maxDetailedBooths: 12;
  activeTextures: number;
  pendingTextures: number;
  logoEntries: number;
  logosRendered: number;
  logosUnavailable: number;
};

export type HardwareDisplayKind = 'robot-arm'|'wearable-sensor'|'solar-compute-module'|'electronics-lab'|'turbine-housing'|'modular-data-center'|'battery-module'|'smartphone'|'power-equipment'|'actuator'|'machined-component'|'inspection-station'|'solar-battery-system'|'empty';
export type RendererHardware = {
  kindsByProfileUrl: ReadonlyMap<string, HardwareDisplayKind>;
  createHardwareDisplay(kind: HardwareDisplayKind): THREE.Group;
  disposeHardwareDisplay(group: THREE.Group): void;
};
export type RendererCompanyDesign = { style:FounderGarmentStyle;baseColor:string;accentColor:string;inkColor:string };
export type RendererCompanyPrint = { texture:THREE.Texture;release():void };
export type RendererMerch = {
  resolveCompanyMerchDesign?(companyId:string): RendererCompanyDesign;
  acquireCompanyMerchPrint?(companyId:string,companyName:string,color?:string,style?:FounderGarmentStyle): RendererCompanyPrint | null;
  createFounderMerch?(options: {companyId:string;companyName:string;color?:string}): THREE.Group;
  createDeskMerch?(options: {companyId:string;companyName:string;width:number;depth:number;color?:string}): THREE.Group;
  disposeMerch(group: THREE.Group): void;
};
export type RendererOptions = {
  layouts: ReadonlyMap<VenueId, ExhibitionLayout>;
  scene: THREE.Scene;
  artwork?: readonly ArtworkEntry[];
  founderPortraitArtifact?: unknown;
  textureLoader?: Pick<THREE.TextureLoader, 'loadAsync'>;
  hardware?: RendererHardware;
  merch?: RendererMerch;
  nearbyRadius?: number;
};

type TextureEntry = { refs:number; texture?:THREE.Texture; promise:Promise<THREE.Texture|undefined>; resolve:(texture:THREE.Texture|undefined)=>void; status:'queued'|'loading'|'loaded'|'failed'; retired:boolean };
class TextureCache {
  private entries = new Map<string, TextureEntry>();
  private queue:Array<{url:string;entry:TextureEntry}>=[];
  private inFlight=0;
  private readonly limit=8;
  private loader: Pick<THREE.TextureLoader, 'loadAsync'>;
  constructor(loader: Pick<THREE.TextureLoader, 'loadAsync'>) { this.loader = loader; }
  acquire(url:string): {ready:Promise<THREE.Texture|undefined>; release:()=>void} {
    let entry=this.entries.get(url);
    let created=false;
    if(!entry){
      let resolve!:(texture:THREE.Texture|undefined)=>void;
      const promise=new Promise<THREE.Texture|undefined>(done=>{resolve=done;});
      entry={refs:0,retired:false,promise,resolve,status:'queued'};
      this.entries.set(url,entry);
      this.queue.push({url,entry});
      created=true;
    }
    entry.refs++;
    if(created)this.pump();
    let released=false;
    return {ready:entry.promise,release:()=>{
      if(released)return; released=true;
      entry!.refs--;
      if(entry!.refs===0){entry!.retired=true;this.entries.delete(url);entry!.texture?.dispose();entry!.texture=undefined;this.pump();}
    }};
  }
  private pump(){
    while(this.inFlight<this.limit&&this.queue.length){
      const {url,entry}=this.queue.shift()!;
      if(entry.retired||entry.refs===0||this.entries.get(url)!==entry){entry.resolve(undefined);continue;}
      entry.status='loading';this.inFlight++;
      void this.loader.loadAsync(url).then(texture=>{
        if(entry.retired||entry.refs===0||this.entries.get(url)!==entry){texture.dispose();entry.resolve(undefined);return;}
        texture.colorSpace=THREE.SRGBColorSpace;entry.texture=texture;entry.status='loaded';entry.resolve(texture);
      },()=>{
        entry.status='failed';entry.retired=true;if(this.entries.get(url)===entry)this.entries.delete(url);entry.resolve(undefined);
      }).finally(()=>{this.inFlight--;this.pump();});
    }
  }
  get size(){return this.entries.size;}
  get pending(){return this.inFlight+this.queue.filter(item=>!item.entry.retired&&item.entry.refs>0).length;}
  get loaded(){return [...this.entries.values()].filter(entry=>entry.texture).length;}
}

type Detail = { group:THREE.Group; releases:Array<()=>void>; owned:Array<THREE.Object3D>; setCutaway:(hidden:boolean)=>void };
type CameraInstance = { mesh:THREE.InstancedMesh; index:number; original:THREE.Matrix4 };
const hitKey='exhibitionHitTarget';
const emptyCameraOccluders:readonly ExhibitionCameraOccluder[]=Object.freeze([]);
const hiddenInstanceMatrix=new THREE.Matrix4().makeScale(0,0,0);
const artBoundsDepth=.02;
function boundsAt(x:number,y:number,z:number,width:number,height:number,depth:number){
  const halfWidth=width/2,halfHeight=height/2,halfDepth=depth/2;
  return new THREE.Box3(
    new THREE.Vector3(x-halfWidth,y-halfHeight,z-halfDepth),
    new THREE.Vector3(x+halfWidth,y+halfHeight,z+halfDepth),
  );
}
function disposeObject(object:THREE.Object3D){
  object.traverse(child=>{if(child instanceof THREE.Mesh){child.geometry.dispose();const materials=Array.isArray(child.material)?child.material:[child.material];for(const material of materials){if(child.userData.ownedTexture&&material instanceof THREE.MeshBasicMaterial)material.map?.dispose();material.dispose();}}});
}
function localAssetUrl(url?:string){return url&&(/^(\/|\.\/|\.\.\/|exhibitor-art\/)/.test(url))&&!url.startsWith('//')&&!url.includes('\\')&&!url.includes(':')?url:undefined;}
function logoIsCleared(entry:ArtworkEntry|undefined){
  if(entry?.kind!=='company-logo'||!localAssetUrl(entry.posterWorldUrl))return false;
  const explicit=entry.permissionState!==undefined?entry.permissionState==='permitted_render_asset':/^written permission for simulator display, dated \d{4}-\d{2}-\d{2}$/i.test(entry.reusePermission?.trim()??'');
  try{return explicit&&new URL(entry.sourceUrl??'').protocol==='https:';}catch{return false;}
}
function fitToBounds(group:THREE.Group,width:number,height:number,depth:number){
  group.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(group);const size=box.getSize(new THREE.Vector3());
  if(size.x>0&&size.y>0&&size.z>0){const scale=Math.min(1,width/size.x,height/size.y,depth/size.z);group.scale.multiplyScalar(scale);group.updateMatrixWorld(true);}
}
function rearDisplayZ(booth:BoothPlacement){return booth.curtainWidth>0&&booth.curtainDepth>0?booth.curtainOffsetZ-booth.curtainDepth/2-.02:booth.standOffsetZ-Math.max(booth.standDepth,.04)/2-.02;}
function createPleatedCurtainGeometry(){
  const pleats=12,segments=pleats*6;
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(let segment=0;segment<=segments;segment++){
    const u=segment/segments,x=u-.5,z=.5*Math.cos(u*pleats*Math.PI*2);
    positions.push(x,-.5,z,x,.5,z);uvs.push(u,0,u,1);
    if(segment<segments){const bottom=segment*2;indices.push(bottom,bottom+2,bottom+1,bottom+1,bottom+2,bottom+3);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

export class ExhibitionRenderer {
  readonly root=new THREE.Group();
  readonly lowDetailMeshes:THREE.InstancedMesh[]=[];
  readonly maxDetailedBooths=12 as const;
  readonly proximityTargets:readonly ExhibitionProximityTarget[];
  private layouts:ReadonlyMap<VenueId,ExhibitionLayout>;
  private cache:TextureCache;
  private artwork:Map<string,ArtworkEntry>;
  private founderPortraitArtifact:unknown;
  private hardware?:RendererHardware;
  private merch?:RendererMerch;
  private radius:number;
  private founderLabelGeometry?:THREE.BufferGeometry;
  private details=new Map<string,Detail>();
  private boothsByVenue=new Map<VenueId,BoothPlacement[]>();
  private runtimeColliders=new Map<VenueId,readonly {x:number;z:number;w:number;d:number}[]>();
  private venueGroups=new Map<VenueId,THREE.Group>();
  private logoRendered=new Set<string>();
  private boothCount=0;
  private logoEntries=0;
  private alive=true;
  private curtainGeometry?:THREE.BufferGeometry;
  private cameraOccludersByVenue=new Map<VenueId,readonly ExhibitionCameraOccluder[]>();
  private cameraInstancesByCompany=new Map<string,CameraInstance[]>();
  private cameraCutawayCompanies=new Set<string>();
  private activeVenue?:VenueId;
  constructor(options:RendererOptions){
    this.layouts=options.layouts;this.hardware=options.hardware;this.merch=options.merch;this.radius=options.nearbyRadius??18;this.founderPortraitArtifact=options.founderPortraitArtifact??founderPortraitSource;
    this.artwork=new Map((options.artwork??[]).map(entry=>[entry.companyId,entry]));
    this.proximityTargets=Object.freeze([...this.layouts.values()].flatMap(layout=>layout.booths.flatMap(booth=>[
      Object.freeze({kind:'company' as const,companyId:booth.companyId,venueId:booth.venueId,position:Object.freeze({x:booth.x,y:booth.floorY,z:booth.z}),approach:Object.freeze({...booth.approach}),floorY:booth.floorY}),
      ...booth.founderPlacements.map(placement=>{const founderId=typeof placement.founder.id==='string'?placement.founder.id:typeof placement.founder.sourceFounderKey==='string'?placement.founder.sourceFounderKey:undefined;return Object.freeze({kind:'founder' as const,companyId:booth.companyId,founderId,venueId:booth.venueId,position:Object.freeze({x:placement.x,y:placement.y,z:placement.z}),approach:Object.freeze({...booth.approach}),floorY:booth.floorY});}),
    ])));
    this.logoEntries=[...this.artwork.values()].filter(logoIsCleared).length;
    this.cache=new TextureCache(options.textureLoader??new THREE.TextureLoader());
    options.scene.add(this.root);
    for(const layout of this.layouts.values()){
      this.boothsByVenue.set(layout.venueId,layout.booths);
      this.runtimeColliders.set(layout.venueId,runtimeCollisionRects(layout));
      this.boothCount+=layout.booths.length;
      const venueGroup=new THREE.Group();venueGroup.name=`exhibition-venue:${layout.venueId}`;venueGroup.visible=false;this.venueGroups.set(layout.venueId,venueGroup);this.root.add(venueGroup);this.addInstances(layout.booths,venueGroup);
      this.cameraOccludersByVenue.set(layout.venueId,Object.freeze(layout.booths.map(booth=>this.createCameraOccluder(booth))));
    }
  }
  private registerCameraInstance(companyId:string,mesh:THREE.InstancedMesh,index:number,matrix:THREE.Matrix4){
    const instances=this.cameraInstancesByCompany.get(companyId)??[];
    instances.push({mesh,index,original:matrix.clone()});
    this.cameraInstancesByCompany.set(companyId,instances);
  }
  private createCameraOccluder(booth:BoothPlacement):ExhibitionCameraOccluder{
    const candidate=this.artwork.get(booth.companyId);
    const entry=candidate?.kind==='company-logo'&&!logoIsCleared(candidate)?undefined:candidate;
    const posterDimensions=entry?.posterWorldDimensions??(entry?.posterWorldWidth&&entry.posterWorldHeight?{width:entry.posterWorldWidth,height:entry.posterWorldHeight}:undefined);
    const rollupDimensions=entry?.rollupWorldDimensions??(entry?.rollupWorldWidth&&entry.rollupWorldHeight?{width:entry.rollupWorldWidth,height:entry.rollupWorldHeight}:undefined);
    const posterWidth=Math.min(booth.boothWidth,1.2),posterHeight=posterDimensions?posterWidth*posterDimensions.height/posterDimensions.width:posterWidth*2/3;
    const rollupWidth=Math.min(booth.standWidth,1.2),rollupHeight=rollupDimensions?rollupWidth*rollupDimensions.height/rollupDimensions.width:1.9;
    const posterUrl=localAssetUrl(entry?.posterWorldUrl),rollupUrl=localAssetUrl(entry?.rollupWorldUrl);
    const reverseZ=rearDisplayZ(booth),bounds:THREE.Box3[]=[];
    if(booth.curtainWidth>0&&booth.curtainDepth>0)bounds.push(boundsAt(booth.x,booth.floorY+1.1,booth.z+booth.curtainOffsetZ,booth.curtainWidth,2.2,booth.curtainDepth));
    bounds.push(boundsAt(booth.x,booth.floorY+1.45,booth.z+booth.standOffsetZ,booth.standWidth,2.9,Math.max(booth.standDepth,.04)));
    if(posterUrl)bounds.push(boundsAt(booth.x,booth.floorY+2.35,booth.z+booth.standOffsetZ+booth.standDepth/2+.03,posterWidth,posterHeight,artBoundsDepth));
    if(rollupUrl)bounds.push(boundsAt(booth.x,booth.floorY+rollupHeight/2,booth.z+booth.standOffsetZ+booth.standDepth/2+.02,rollupWidth,rollupHeight,artBoundsDepth));
    if(rollupUrl)bounds.push(boundsAt(booth.x,booth.floorY+rollupHeight/2,booth.z+reverseZ,rollupWidth,rollupHeight,artBoundsDepth));
    else if(posterUrl)bounds.push(boundsAt(booth.x,booth.floorY+2.35,booth.z+reverseZ,posterWidth,posterHeight,artBoundsDepth));
    const fallbackWidth=Math.min(booth.boothWidth,1.2);
    bounds.push(boundsAt(booth.x,booth.floorY+2.35,booth.z+booth.standOffsetZ+booth.standDepth/2+.04,fallbackWidth,.32,artBoundsDepth));
    bounds.push(boundsAt(booth.x,booth.floorY+2.35,booth.z+reverseZ,fallbackWidth,.32,artBoundsDepth));
    return Object.freeze({companyId:booth.companyId,bounds:Object.freeze(bounds),setCutaway:(hidden:boolean)=>this.setCameraCutaway(booth.companyId,hidden)});
  }
  private setCameraCutaway(companyId:string,hidden:boolean){
    if(!this.alive)return;
    const isHidden=this.cameraCutawayCompanies.has(companyId);
    if(isHidden===hidden)return;
    if(hidden)this.cameraCutawayCompanies.add(companyId);else this.cameraCutawayCompanies.delete(companyId);
    for(const instance of this.cameraInstancesByCompany.get(companyId)??[]){
      instance.mesh.setMatrixAt(instance.index,hidden?hiddenInstanceMatrix:instance.original);
      instance.mesh.instanceMatrix.needsUpdate=true;
      instance.mesh.boundingBox=null;
      instance.mesh.boundingSphere=null;
    }
    this.details.get(companyId)?.setCutaway(hidden);
  }
  private addInstances(tops:BoothPlacement[],parent:THREE.Group){
    if(tops.length===0)return;
    const topGeo=new THREE.BoxGeometry(1,1,1),legGeo=new THREE.BoxGeometry(1,1,1);
    const material=new THREE.MeshStandardMaterial({color:'#dfc6a0',roughness:.86});
    const topMesh=new THREE.InstancedMesh(topGeo,material,tops.length);topMesh.name='exhibition-tables';
    const legMesh=new THREE.InstancedMesh(legGeo,material,tops.length*4);legMesh.name='exhibition-table-legs';
    const standMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:'#49645c',roughness:.9}),tops.length);standMesh.name='exhibition-stands';
    const curtainBooths=tops.filter(booth=>booth.curtainWidth>0&&booth.curtainDepth>0);
    const curtainMesh=curtainBooths.length?new THREE.InstancedMesh(this.curtainGeometry??=createPleatedCurtainGeometry(),new THREE.MeshStandardMaterial({color:'#292c28',roughness:.98,metalness:0,side:THREE.DoubleSide}),curtainBooths.length):undefined;
    if(curtainMesh)curtainMesh.name='exhibition-curtains';
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),quaternion=new THREE.Quaternion();
    tops.forEach((booth,index)=>{
      position.set(booth.x,booth.floorY+1.03,booth.z);scale.set(booth.boothWidth,.08,booth.boothDepth);matrix.compose(position,quaternion,scale);topMesh.setMatrixAt(index,matrix);
      topMesh.userData[hitKey]??=[];topMesh.userData[hitKey][index]={kind:'company',companyId:booth.companyId,venueId:booth.venueId,approach:booth.approach,floorY:booth.floorY};
      const legPositions=[[-1,-1],[1,-1],[-1,1],[1,1]];
      legPositions.forEach(([sx,sz],legIndex)=>{position.set(booth.x+sx*(booth.boothWidth/2-.08),booth.floorY+.51,booth.z+sz*(booth.boothDepth/2-.08));scale.set(.08,1.02,.08);matrix.compose(position,quaternion,scale);const i=index*4+legIndex;legMesh.setMatrixAt(i,matrix);legMesh.userData[hitKey]??=[];legMesh.userData[hitKey][i]=topMesh.userData[hitKey][index];});
      position.set(booth.x,booth.floorY+1.45,booth.z+booth.standOffsetZ);scale.set(booth.standWidth,2.9,Math.max(booth.standDepth,.04));matrix.compose(position,quaternion,scale);standMesh.setMatrixAt(index,matrix);this.registerCameraInstance(booth.companyId,standMesh,index,matrix);standMesh.userData[hitKey]??=[];standMesh.userData[hitKey][index]=topMesh.userData[hitKey][index];
    });
    curtainBooths.forEach((booth,index)=>{position.set(booth.x,booth.floorY+1.1,booth.z+booth.curtainOffsetZ);scale.set(booth.curtainWidth,2.2,booth.curtainDepth);matrix.compose(position,quaternion,scale);curtainMesh!.setMatrixAt(index,matrix);this.registerCameraInstance(booth.companyId,curtainMesh!,index,matrix);curtainMesh!.userData[hitKey]??=[];curtainMesh!.userData[hitKey][index]=topMesh.userData[hitKey][tops.indexOf(booth)];});
    topMesh.instanceMatrix.needsUpdate=true;legMesh.instanceMatrix.needsUpdate=true;
    standMesh.instanceMatrix.needsUpdate=true;parent.add(topMesh,legMesh,standMesh);this.lowDetailMeshes.push(topMesh,legMesh,standMesh);
    if(curtainMesh){curtainMesh.instanceMatrix.needsUpdate=true;parent.add(curtainMesh);this.lowDetailMeshes.push(curtainMesh);}
    const founderPlacements=tops.flatMap(booth=>booth.founderPlacements.map((placement,index)=>({booth,placement,index})));
    if(founderPlacements.length){
      const shirtCount=founderPlacements.length*PLAYER_AVATAR_SHAPE.shirt.length,legCount=founderPlacements.length*PLAYER_AVATAR_SHAPE.legs.length;
      const shirts=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.85}),shirtCount);shirts.name='exhibition-founder-shirts';shirts.userData.avatarPart='shirt';shirts.castShadow=true;shirts.receiveShadow=true;
      const legs=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:'#344a45',roughness:.85}),legCount);legs.name='exhibition-founder-legs';legs.userData.avatarPart='legs';legs.castShadow=true;legs.receiveShadow=true;
      const heads=new THREE.InstancedMesh(new THREE.SphereGeometry(PLAYER_AVATAR_SHAPE.head.radius,PLAYER_AVATAR_SHAPE.head.widthSegments,PLAYER_AVATAR_SHAPE.head.heightSegments),new THREE.MeshStandardMaterial({color:'#cda985',roughness:.85}),founderPlacements.length);heads.name='exhibition-founder-heads';heads.userData.avatarPart='head';heads.castShadow=true;
      const companyColors=new Map<string,THREE.Color>();
      founderPlacements.forEach(({booth,placement,index},founderIndex)=>{
        const founderId=typeof placement.founder.id==='string'?placement.founder.id:typeof placement.founder.sourceFounderKey==='string'?placement.founder.sourceFounderKey:undefined;
        const target={kind:'founder',companyId:booth.companyId,founderId,founderIndex:index,venueId:booth.venueId,approach:booth.approach,floorY:booth.floorY,founder:placement.founder};
        let shirtColor=companyColors.get(booth.companyId);
        if(!shirtColor){const design=this.merch?.resolveCompanyMerchDesign?.(booth.companyId);shirtColor=new THREE.Color(design?.baseColor??'#ed6835');companyColors.set(booth.companyId,shirtColor);}
        PLAYER_AVATAR_SHAPE.shirt.forEach((part,partIndex)=>{
          const instanceIndex=founderIndex*PLAYER_AVATAR_SHAPE.shirt.length+partIndex;
          position.set(placement.x+part.position[0],placement.y+part.position[1],placement.z+part.position[2]);scale.set(part.size[0],part.size[1],part.size[2]);matrix.compose(position,quaternion,scale);shirts.setMatrixAt(instanceIndex,matrix);shirts.setColorAt(instanceIndex,shirtColor);
          shirts.userData[hitKey]??=[];shirts.userData[hitKey][instanceIndex]=target;
        });
        PLAYER_AVATAR_SHAPE.legs.forEach((part,partIndex)=>{
          const instanceIndex=founderIndex*PLAYER_AVATAR_SHAPE.legs.length+partIndex;
          position.set(placement.x+part.position[0],placement.y+part.position[1],placement.z+part.position[2]);scale.set(part.size[0],part.size[1],part.size[2]);matrix.compose(position,quaternion,scale);legs.setMatrixAt(instanceIndex,matrix);
          legs.userData[hitKey]??=[];legs.userData[hitKey][instanceIndex]=target;
        });
        position.set(placement.x+PLAYER_AVATAR_SHAPE.head.position[0],placement.y+PLAYER_AVATAR_SHAPE.head.position[1],placement.z+PLAYER_AVATAR_SHAPE.head.position[2]);scale.set(1,1,1);matrix.compose(position,quaternion,scale);heads.setMatrixAt(founderIndex,matrix);
        heads.userData[hitKey]??=[];heads.userData[hitKey][founderIndex]=target;
      });
      for(const mesh of [shirts,legs,heads])mesh.instanceMatrix.needsUpdate=true;
      if(shirts.instanceColor)shirts.instanceColor.needsUpdate=true;
      parent.add(shirts,legs,heads);this.lowDetailMeshes.push(shirts,legs,heads);
    }
  }
  update(position:RenderPosition):RenderStats{
    if(!this.alive)return this.stats();
    if(this.activeVenue!==undefined&&this.activeVenue!==position.venueId)for(const companyId of [...this.cameraCutawayCompanies])this.setCameraCutaway(companyId,false);
    this.activeVenue=position.venueId;
    for(const [venueId,group] of this.venueGroups)group.visible=venueId===position.venueId;
    const nearby=(this.boothsByVenue.get(position.venueId)??[]).map(booth=>({booth,d:Math.hypot(booth.x-position.x,booth.z-position.z)})).filter(item=>item.d<=this.radius).sort((a,b)=>a.d-b.d).slice(0,this.maxDetailedBooths);
    const wanted=new Set(nearby.map(item=>item.booth.companyId));
    for(const [id,detail] of this.details)if(!wanted.has(id)){this.evict(id,detail);}
    for(const {booth} of nearby)if(!this.details.has(booth.companyId))this.createDetail(booth);
    return this.stats();
  }
  private createDetail(booth:BoothPlacement){
    const group=new THREE.Group();group.name=`booth-detail:${booth.companyId}`;group.position.set(booth.x,booth.floorY,booth.z);group.userData.companyId=booth.companyId;group.userData[hitKey]={kind:'company',companyId:booth.companyId,venueId:booth.venueId,approach:booth.approach,floorY:booth.floorY};this.root.add(group);
    const coverHitTarget={...group.userData[hitKey],kind:'company-cover'};
    const releases:Array<()=>void>=[];const owned:THREE.Object3D[]=[];
    const candidate=this.artwork.get(booth.companyId);
    const entry=candidate?.kind==='company-logo'&&!logoIsCleared(candidate)?undefined:candidate;
    let cutawayHidden=this.cameraCutawayCompanies.has(booth.companyId);
    const fallback=this.addBranding(group,booth,!localAssetUrl(entry?.posterWorldUrl)&&!localAssetUrl(entry?.rollupWorldUrl),coverHitTarget);owned.push(fallback.mesh);
    fallback.setCutaway(cutawayHidden);
    const artFaces:THREE.Mesh[]=[];
    const addPlane=(url:string|undefined,width:number,height:number,x:number,y:number,z:number,role:'poster'|'rollup',backZ?:number)=>{
      if(!url)return;
      const lease=this.cache.acquire(url);releases.push(lease.release);
      void lease.ready.then(texture=>{
        if(!this.alive||this.details.get(booth.companyId)?.group!==group)return;
        if(!texture){fallback.setUnavailable();return;}
        const addFace=(face:'front'|'back',faceZ:number)=>{
          const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.FrontSide});
          const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
          mesh.position.set(x,y,faceZ);if(face==='back')mesh.rotation.y=Math.PI;mesh.visible=!cutawayHidden;
          mesh.userData.companyId=booth.companyId;mesh.userData[hitKey]=coverHitTarget;mesh.userData.artRole=role;mesh.userData.artFace=face;mesh.userData.artDimensions={width,height};
          group.add(mesh);owned.push(mesh);artFaces.push(mesh);
        };
        addFace('front',z);
        if(backZ!==undefined)addFace('back',backZ);
        if(logoIsCleared(entry)&&role==='poster')this.logoRendered.add(booth.companyId);
      });
    };
    const posterDimensions=entry?.posterWorldDimensions??(entry?.posterWorldWidth&&entry.posterWorldHeight?{width:entry.posterWorldWidth,height:entry.posterWorldHeight}:undefined);
    const rollupDimensions=entry?.rollupWorldDimensions??(entry?.rollupWorldWidth&&entry.rollupWorldHeight?{width:entry.rollupWorldWidth,height:entry.rollupWorldHeight}:undefined);
    const posterWidth=Math.min(booth.boothWidth,1.2),posterHeight=posterDimensions?posterWidth*posterDimensions.height/posterDimensions.width:posterWidth*2/3;
    const rollupWidth=Math.min(booth.standWidth,1.2),rollupHeight=rollupDimensions?rollupWidth*rollupDimensions.height/rollupDimensions.width:1.9;
    const reverseBackZ=rearDisplayZ(booth);
    const reverseRole=localAssetUrl(entry?.rollupWorldUrl)?'rollup':'poster';
    addPlane(localAssetUrl(entry?.posterWorldUrl),posterWidth,posterHeight,0,2.35,booth.standOffsetZ+booth.standDepth/2+.03,'poster',reverseRole==='poster'?reverseBackZ:undefined);
    addPlane(localAssetUrl(entry?.rollupWorldUrl),rollupWidth,rollupHeight,0,rollupHeight/2,booth.standOffsetZ+booth.standDepth/2+.02,'rollup',reverseRole==='rollup'?reverseBackZ:undefined);
    for(const [index,placement] of booth.founderPlacements.entries())this.addFounderPortrait(group,booth,placement,index,releases,owned);
    const hardwareKind=booth.record.ycProfileUrl?this.hardware?.kindsByProfileUrl.get(booth.record.ycProfileUrl):undefined;
    const hasHardware=Boolean(this.hardware&&hardwareKind&&hardwareKind!=='empty'),hasDesk=Boolean(this.merch?.createDeskMerch);
    const regionWidth=hasHardware&&hasDesk?Math.max(.2,(booth.boothWidth-.16)/2):booth.boothWidth-.08;
    const regionCenter=hasHardware&&hasDesk?regionWidth/2+.08:0;
    if(this.hardware&&hardwareKind&&hardwareKind!=='empty'){
      const display=this.hardware.createHardwareDisplay(hardwareKind);fitToBounds(display,regionWidth-.02,1.25,booth.boothDepth-.08);display.position.set(hasDesk?-regionCenter:0,1.07,0);display.userData.companyId=booth.companyId;display.userData.hardwareDisplayNotice=true;display.userData[hitKey]=group.userData[hitKey];group.add(display);owned.push(display);owned.push(this.addNotice(group,'Original category illustration; not an accurate depiction of the company’s product.',booth,hasDesk?-regionCenter:0));
    }
    if(this.merch?.acquireCompanyMerchPrint)for(const [index,founder] of booth.founderPlacements.entries()){
      const print=this.merch.acquireCompanyMerchPrint(booth.companyId,booth.record.name);
      if(!print)continue;
      const founderId=typeof founder.founder.id==='string'?founder.founder.id:typeof founder.founder.sourceFounderKey==='string'?founder.founder.sourceFounderKey:undefined;
      const material=new THREE.MeshBasicMaterial({map:print.texture,color:0xffffff,transparent:true,alphaTest:.02,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});material.needsUpdate=true;
      const label=new THREE.Mesh(this.founderLabelGeometry??=new THREE.PlaneGeometry(...PLAYER_AVATAR_SHAPE.label.size),material);
      label.name='founder-company-label';label.position.set(founder.x-booth.x,founder.y-booth.floorY+PLAYER_AVATAR_SHAPE.label.position[1],founder.z-booth.z+PLAYER_AVATAR_SHAPE.label.position[2]);
      label.userData.companyId=booth.companyId;label.userData.founderId=founderId;label.userData.avatarPart='label';label.userData[hitKey]={kind:'founder',companyId:booth.companyId,founderId,founderIndex:index,venueId:booth.venueId,approach:booth.approach,floorY:booth.floorY,founder:founder.founder};
      group.add(label);let released=false;releases.push(()=>{if(released)return;released=true;label.removeFromParent();material.dispose();print.release();});
    }
    if(this.merch?.createDeskMerch){
      const merch=this.merch.createDeskMerch({companyId:booth.companyId,companyName:booth.record.name,width:regionWidth,depth:booth.boothDepth-.08});fitToBounds(merch,regionWidth-.02,1,booth.boothDepth-.08);merch.position.set(hasHardware?regionCenter:0,1.07,0);merch.userData.merchOwned=true;merch.userData.companyId=booth.companyId;merch.userData[hitKey]=group.userData[hitKey];group.add(merch);owned.push(merch);
    }
    const setCutaway=(hidden:boolean)=>{cutawayHidden=hidden;fallback.setCutaway(hidden);for(const mesh of artFaces)mesh.visible=!hidden;};
    this.details.set(booth.companyId,{group,releases,owned,setCutaway});this.venueGroups.get(booth.venueId)?.add(group);
  }
  private addFounderPortrait(group:THREE.Group,booth:BoothPlacement,placement:FounderPlacement,index:number,releases:Array<()=>void>,owned:THREE.Object3D[]){
    const founderName=placement.founder.name;
    if(typeof founderName!=='string'||!founderName.trim())return;
    const sourceFounderId=typeof placement.founder.founderId==='string'?placement.founder.founderId:undefined;
    const identity:FounderPortraitIdentity={companyId:booth.companyId,founderName,...(sourceFounderId?{founderId:sourceFounderId}:{})};
    const resolution=resolveFounderPortrait(this.founderPortraitArtifact,identity);
    if(resolution.status!=='available')return;
    const lease=this.cache.acquire(resolution.imageUrl);releases.push(lease.release);
    const founderId=typeof placement.founder.id==='string'?placement.founder.id:typeof placement.founder.sourceFounderKey==='string'?placement.founder.sourceFounderKey:undefined;
    const hitTarget={kind:'founder',companyId:booth.companyId,founderId,founderIndex:index,venueId:booth.venueId,approach:booth.approach,floorY:booth.floorY,founder:placement.founder};
    void lease.ready.then(texture=>{
      if(!texture||!this.alive||this.details.get(booth.companyId)?.group!==group)return;
      const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
      const photo=new THREE.Mesh(new THREE.PlaneGeometry(.34,.42),material);
      photo.name='exhibition-founder-photo';
      photo.position.set(placement.x-booth.x,placement.y-booth.floorY+PLAYER_AVATAR_SHAPE.head.position[1],placement.z-booth.z+PLAYER_AVATAR_SHAPE.head.radius+.01);
      photo.userData.companyId=booth.companyId;photo.userData.founderId=founderId;photo.userData.avatarPart='portrait';photo.userData[hitKey]=hitTarget;
      group.add(photo);owned.push(photo);
    });
  }
  private addBranding(parent:THREE.Group,booth:BoothPlacement,unavailable:boolean,hitTarget:Record<string,unknown>){
    if(typeof document==='undefined')return {mesh:new THREE.Group(),setUnavailable:()=>{},setCutaway:()=>{}};
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160;
    const context=canvas.getContext('2d');if(!context)return {mesh:new THREE.Group(),setUnavailable:()=>{},setCutaway:()=>{}};
    const draw=(_missing:boolean)=>{context.fillStyle='#f4eddc';context.fillRect(0,0,canvas.width,canvas.height);context.fillStyle='#203e35';context.font='bold 34px sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText(booth.record.name,canvas.width/2,80,740);texture.needsUpdate=true;};
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    draw(unavailable);
    let unavailableNow=unavailable,cutaway=false;
    const group=new THREE.Group();group.userData.companyId=booth.companyId;
    const makeFace=(face:'front'|'back',z:number)=>{
      const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.FrontSide});
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(booth.boothWidth,1.2),.32),material);
      mesh.position.set(0,2.35,z);if(face==='back')mesh.rotation.y=Math.PI;
      mesh.userData.companyId=booth.companyId;mesh.userData[hitKey]=hitTarget;mesh.userData.artRole='fallback-branding';mesh.userData.artFace=face;mesh.userData.artDimensions={width:Math.min(booth.boothWidth,1.2),height:.32};mesh.visible=unavailableNow&&!cutaway;
      if(face==='front')mesh.userData.ownedTexture=true;
      group.add(mesh);return mesh;
    };
    const front=makeFace('front',booth.standOffsetZ+booth.standDepth/2+.04),back=makeFace('back',rearDisplayZ(booth));
    parent.add(group);
    return {mesh:group,setUnavailable:()=>{unavailableNow=true;front.visible=unavailableNow&&!cutaway;back.visible=unavailableNow&&!cutaway;draw(true);},setCutaway:(hidden:boolean)=>{cutaway=hidden;front.visible=unavailableNow&&!cutaway;back.visible=unavailableNow&&!cutaway;}};
  }
  private addNotice(parent:THREE.Group,label:string,booth:BoothPlacement,x:number){
    if(typeof document==='undefined')return new THREE.Group();
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=64;const context=canvas.getContext('2d');if(!context)return new THREE.Group();
    context.fillStyle='#203e35';context.fillRect(0,0,canvas.width,canvas.height);context.fillStyle='#f4eddc';context.font='18px sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText(label,canvas.width/2,32,500);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.15),material);mesh.position.set(x,2.05,booth.boothDepth/2+.04);mesh.userData.companyId=booth.companyId;mesh.userData.ownedTexture=true;parent.add(mesh);return mesh;
  }
  private evict(id:string,detail:Detail){
    this.details.delete(id);this.logoRendered.delete(id);for(const release of detail.releases)release();
    for(const object of detail.owned){if(this.hardware&&object instanceof THREE.Group&&object.userData.hardwareDisplayNotice)this.hardware.disposeHardwareDisplay(object);else if(this.merch&&object instanceof THREE.Group&&object.userData.merchOwned)this.merch.disposeMerch(object);else disposeObject(object);object.removeFromParent();}
    detail.group.removeFromParent();
  }
  getRuntimeColliders(venueId:VenueId,floorY?:number){
    const layout=this.layouts.get(venueId);
    if(floorY!==undefined&&layout&&Math.abs(layout.floorY-floorY)>.5)return [];
    return this.runtimeColliders.get(venueId)??[];
  }
  getCameraOccluders(venueId:VenueId):readonly ExhibitionCameraOccluder[]{return this.cameraOccludersByVenue.get(venueId)??emptyCameraOccluders;}
  resolveHit(object:THREE.Object3D,instanceId?:number){
    if(instanceId!==undefined){const target=object.userData[hitKey]?.[instanceId];if(target)return {...target};}
    for(let current:THREE.Object3D|null=object;current;current=current.parent){
      const target=current.userData[hitKey];if(target&& !Array.isArray(target))return {...target};
      if(current.userData.companyId)return {kind:current.userData.founderId?'founder':'company',companyId:current.userData.companyId,founderId:current.userData.founderId};
    }
    return undefined;
  }
  stats():RenderStats{return {boothCount:this.boothCount,detailedBoothCount:this.details.size,maxDetailedBooths:12,activeTextures:this.cache.loaded,pendingTextures:this.cache.pending,logoEntries:this.logoEntries,logosRendered:this.logoRendered.size,logosUnavailable:this.boothCount-this.logoEntries};}
  dispose(){if(!this.alive)return;for(const companyId of [...this.cameraCutawayCompanies])this.setCameraCutaway(companyId,false);this.alive=false;for(const [id,detail] of this.details)this.evict(id,detail);this.root.removeFromParent();const disposedGeometries=new Set<THREE.BufferGeometry>();for(const mesh of this.lowDetailMeshes){if(!disposedGeometries.has(mesh.geometry)){disposedGeometries.add(mesh.geometry);mesh.geometry.dispose();}if(Array.isArray(mesh.material))mesh.material.forEach(material=>material.dispose());else mesh.material.dispose();}this.founderLabelGeometry?.dispose();this.founderLabelGeometry=undefined;this.lowDetailMeshes.length=0;}
}
