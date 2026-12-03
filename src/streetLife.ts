import * as T from 'three';
import {FOOD_TRUCKS,PEDESTRIANS,TBPN_DESK,advancePedestrianTime,canJoinStreetDesk,pedestrianBodyObstacleAt,pedestrianPose,streetLifeObstacleList,type PedestrianSpec,type StreetPoint} from './streetLifeData';
import {humanBodyObstacle,streetBodyFootprint} from './human-collision';
import {createTBPNHosts,TBPN_HOSTS,type TBPNHostAvatarFactory} from './tbpnHosts';
import {createProceduralAvatar,PLAYER_AVATAR_SHAPE} from './player-avatar';
import {createNameplate,disposeNameplate} from './nameplate';

type Options = {parent:T.Group; host:HTMLElement;hostAvatarFactory?:TBPNHostAvatarFactory};
type Label = {mesh:T.Mesh; set:(lines:string[])=>void};
/** Self-contained scenery + local interaction. No requests, storage, media or accounts. */
export function createStreetLife({parent,host,hostAvatarFactory}:Options) {
  const root=new T.Group();root.name='street-life';parent.add(root);
  const staticRoot=new T.Group();root.add(staticRoot);
  const dynamicRoot=new T.Group();root.add(dynamicRoot);
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
  const instances:T.InstancedMesh[]=[];
  const cube=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,12,8),cylinder=new T.CylinderGeometry(1,1,1,12);
  [cube,sphere,cylinder].forEach(g=>geometries.add(g));
  const playerHeadGeometry=new T.SphereGeometry(1,PLAYER_AVATAR_SHAPE.head.widthSegments,PLAYER_AVATAR_SHAPE.head.heightSegments);geometries.add(playerHeadGeometry);
  const palette=new Map<string,T.MeshStandardMaterial>();
  const material=(color:string,metal=false)=>{
    const key=color+metal;
    if(!palette.has(key)){const m=new T.MeshStandardMaterial({color,roughness:metal?.38:.78,metalness:metal?.55:0});palette.set(key,m);materials.add(m);}
    return palette.get(key)!;
  };
  function shape(group:T.Object3D,geometry:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,color:string,metal=false){
    const m=new T.Mesh(geometry,material(color,metal));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
  }
  const box=(g:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:string,metal=false)=>shape(g,cube,x,y,z,w,h,d,c,metal);
  const ball=(g:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>shape(g,sphere,x,y,z,w,h,d,c);
  const tube=(g:T.Object3D,x:number,y:number,z:number,r:number,h:number,c:string,metal=false)=>shape(g,cylinder,x,y,z,r,h,r,c,metal);
  function beam(g:T.Object3D,a:T.Vector3,b:T.Vector3,width:number,color:string){const m=box(g,0,0,0,width,a.distanceTo(b),width,color,true);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return m;}
  function label(g:T.Object3D,lines:string[],x:number,y:number,z:number,w:number,h:number,fg:string,bg:string):Label {
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.max(128,Math.round(1024*h/w));
    const ctx=canvas.getContext('2d')!,tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;textures.add(tx);
    const m=new T.MeshBasicMaterial({map:tx,side:T.DoubleSide});materials.add(m);
    const geometry=new T.PlaneGeometry(w,h);geometries.add(geometry);
    const mesh=new T.Mesh(geometry,m);mesh.position.set(x,y,z);g.add(mesh);
    const set=(text:string[])=>{ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';const lineH=canvas.height/(text.length+.45);ctx.font=`700 ${Math.min(lineH*.65,canvas.width/Math.max(...text.map(s=>s.length)) * 1.45)}px Arial, sans-serif`;text.forEach((s,i)=>ctx.fillText(s,512,lineH*(i+.72),950));tx.needsUpdate=true;};
    set(lines);return {mesh,set};
  }
  function cup(g:T.Object3D,x:number,y:number,z:number,color='#f5e4bd') {tube(g,x,y,z,.09,.2,color);tube(g,x,y+.105,z,.1,.025,'#f6eee1');tube(g,x+.02,y+.2,z,.012,.2,'#cf8255');}
  function foodPoster(g:T.Object3D,index:number) {
    // An original image decal, not extruded lettering or a borrowed logo.
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=640;
    const ctx=canvas.getContext('2d')!;ctx.fillStyle='#f2e4bc';ctx.fillRect(0,0,512,640);
    ctx.strokeStyle=index?'#397d73':'#bd593b';ctx.lineWidth=9;ctx.strokeRect(16,16,480,608);
    ctx.fillStyle='#253e3b';ctx.textAlign='center';ctx.font='bold 37px Arial';ctx.fillText(index?'STEAM WINDOW':'LITTLE TORTILLA',256,78,448);
    ctx.font='19px Arial';ctx.fillText(index?'HAND-FOLDED. STEAMED FRESH.':'PRESSED FRESH. MADE WITH LOVE.',256,112,450);
    ctx.fillStyle='#cfb579';ctx.beginPath();ctx.ellipse(256,330,182,86,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#faf3dd';ctx.beginPath();ctx.ellipse(256,318,176,81,0,0,Math.PI*2);ctx.fill();
    for(let i=0;i<3;i++){
      const x=152+i*104,y=303+(i%2)*22;
      ctx.fillStyle=index?'#dfc898':'#d69b3e';ctx.beginPath();ctx.ellipse(x,y,55,index?39:56,index?-.18:.12,Math.PI,Math.PI*2);ctx.lineTo(x+55,y+14);ctx.quadraticCurveTo(x,y+45,x-55,y+14);ctx.closePath();ctx.fill();
      if(index){ctx.strokeStyle='#ac8c56';ctx.lineWidth=3;for(let j=0;j<5;j++){ctx.beginPath();ctx.moveTo(x-35+j*17,y-8);ctx.quadraticCurveTo(x-22+j*12,y-45,x-10+j*10,y-30);ctx.stroke();}}
      else for(let j=0;j<9;j++){ctx.fillStyle=['#658349','#965132','#ca6544'][j%3];ctx.beginPath();ctx.ellipse(x-36+j*9,y-13-(j%3)*7,12,7,.4,0,Math.PI*2);ctx.fill();}
    }
    ctx.fillStyle='#568349';ctx.beginPath();ctx.arc(375,362,26,0,Math.PI*2);ctx.fill();ctx.fillStyle='#dae191';ctx.beginPath();ctx.arc(375,362,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#253e3b';ctx.font='bold 41px Arial';ctx.fillText(index?'SIX DUMPLINGS':'THREE TACOS',256,470,450);
    ctx.font='bold 31px Arial';ctx.fillText(index?'GINGER / CHILI / SOY':'ROASTED CORN / LIME',256,518,450);
    ctx.font='20px Arial';ctx.fillText(index?'ASK ABOUT TODAY’S FILLING':'SALSA MADE HERE, EVERY DAY',256,564,450);
    ctx.font='17px Arial';ctx.fillText('A FICTIONAL NEIGHBORHOOD KITCHEN',256,603,450);
    const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;textures.add(tx);
    const m=new T.MeshBasicMaterial({map:tx,side:T.DoubleSide});materials.add(m);const geometry=new T.PlaneGeometry(1.05,1.31);geometries.add(geometry);
    const poster=new T.Mesh(geometry,m);poster.position.set(0,.88,.13);g.add(poster);
  }

  // Food-truck geometry and menu artwork are original; the station mark is credited below.
  FOOD_TRUCKS.forEach((truck,index)=>{
    const g=new T.Group();g.name=truck.id;g.position.set(truck.x,0,truck.z);staticRoot.add(g);
    // Real serving aperture: the vendor is no longer hidden behind a black
    // rectangle pasted on a solid vehicle body.
    box(g,0,.96,0,6.4,.94,2.4,truck.color);
    box(g,0,1.53,-1.12,6.4,2.25,.16,truck.color);
    box(g,-3.12,1.53,0,.16,2.25,2.4,truck.color);
    box(g,-2.96,1.99,1.12,.48,1.1,.16,truck.color);
    box(g,1.6,1.99,1.12,1.04,1.1,.16,truck.color);
    box(g,-.82,2.56,1.12,3.8,.3,.16,truck.color);
    box(g,-.82,1.5,0,3.8,.12,2.25,'#b9c0b0',true);
    box(g,0,.5,0,6.65,.3,2.55,'#d6c9ac',true);box(g,-.75,2.74,0,4.8,.2,2.6,'#f5e8cd');
    // Cab with a separate bonnet, windscreen, door and mirrors.
    box(g,2.45,1.15,0,1.6,1.18,2.43,truck.color);box(g,2.4,2.1,.01,1.5,.92,2.35,'#344f58');
    box(g,2.45,2.62,0,1.6,.16,2.48,'#f5e8cd');box(g,3.25,1.4,0,.32,.24,2.52,'#e3d9c2',true);
    box(g,2.4,1.6,1.23,1.25,.16,.035,'#e5dbc6');box(g,2.86,1.2,1.24,.2,.055,.03,'#293f46',true);
    box(g,2.35,2.1,1.195,.055,.83,.035,'#e6d9be');box(g,3.16,2.08,0,.04,.88,2.29,'#48616a');
    for(const x of [1.74,3.1])box(g,x,2.08,1.21,.055,.88,.045,'#e6d9be');
    const reflection=box(g,2.12,2.17,1.222,.07,.68,.014,'#9cbbb8');reflection.rotation.z=-.45;
    for(const side of [-1,1]){box(g,2.4,2.05,side*1.4,.34,.38,.12,'#263e47');box(g,2.4,1.93,side*1.27,.045,.07,.32,'#e5dbc6',true);box(g,3.43,1.45,side*.85,.03,.3,.42,'#fff0b8');}
    for(const x of [-2.1,2.05])for(const z of [-1.22,1.22]){
      const wheel=tube(g,x,.58,z,.52,.23,'#2f363c');wheel.rotation.x=Math.PI/2;const hub=tube(g,x,.58,z*1.05,.25,.24,'#c3c6bb',true);hub.rotation.x=Math.PI/2;
      for(let i=0;i<8;i++){const a=i*Math.PI/4;ball(g,x+Math.sin(a)*.16,.58+Math.cos(a)*.16,z*1.16,.035,.035,.025,'#59615f');}
      for(let i=0;i<16;i++){const a=i*Math.PI/8;const tread=box(g,x+Math.sin(a)*.505,.58+Math.cos(a)*.505,z,.09,.04,.25,'#232e32');tread.rotation.z=-a;}
    }
    box(g,-.82,1.92,-.99,3.8,1.05,.035,'#415c59');box(g,-.82,1.37,1.46,4.15,.13,.65,'#e6dac1',true);
    box(g,-.82,1.92,1.25,.055,1.05,.05,'#c5c9b8');
    // Brushed sill, panel seams and fasteners hold up at walking distance.
    for(const x of [-2.75,1.11])box(g,x,1.93,1.235,.055,1.08,.07,'#d6d8c7',true);
    box(g,-.82,2.44,1.235,3.92,.06,.07,'#d6d8c7',true);
    for(const x of [-2.9,-.15,1.44])box(g,x,.97,1.207,.018,.81,.014,'#89573e');
    for(let i=0;i<24;i++)ball(g,-3.04+i*.26,.57,1.217,.022,.022,.013,'#dfd5bb');
    for(const x of [-3.12,1.38])for(const y of [.76,1.2,1.65,2.1])ball(g,x,y,1.219,.025,.025,.015,'#dfd5bb');
    for(let i=0;i<5;i++)box(g,3.431,1.13,-.51+i*.25,.015,.25,.055,'#53615e',true);
    for(const z of [-.85,.85]){box(g,-3.208,.93,z,.025,.29,.19,'#993f2c');box(g,-3.212,.99,z,.03,.08,.2,'#eeae55');}
    const plate=label(g,['LOCAL / 26'],3.442,.77,0,.6,.16,'#34505a','#e6d8b6');plate.mesh.rotation.y=Math.PI/2;
    // Raised serving hatch with striped canvas canopy and scalloped trim.
    for(let i=0;i<12;i++){const x=-2.88+i*.36;const canopy=box(g,x,2.67,1.64,.36,.075,1.02,i%2?truck.accent:'#f8edda');canopy.rotation.x=-.13;box(g,x,2.51,2.13,.36,.24,.045,i%2?truck.accent:'#f8edda');}
    for(const x of [-2.8,1.05])beam(g,new T.Vector3(x,1.43,1.27),new T.Vector3(x,2.6,2.1),.035,'#dacdb7');
    for(const x of [-2.85,1.25])box(g,x,3.17,.05,.055,.86,.055,'#d6c9ac',true);
    // Separate outward-facing surfaces keep the sidewalk/rear headline readable.
    const roofFront=label(g,[truck.name],-.8,3.65,.05,4.8,.53,'#fdf2d7',truck.color);
    (roofFront.mesh.material as T.Material).side=T.FrontSide;
    const roofBack=label(g,[truck.name],-.8,3.65,.035,4.8,.53,'#fdf2d7',truck.color);
    roofBack.mesh.rotation.y=Math.PI;(roofBack.mesh.material as T.Material).side=T.FrontSide;
    label(g,[truck.name],-.8,1.02,1.22,3.9,.36,'#fff1d3',truck.color);
    label(g,[truck.subtitle],-.8,2.32,1.255,3.7,.24,'#f7eccf','#283f43');
    const rear=label(g,[truck.name],-.8,2,-1.215,4.3,.65,'#fdf2d7',truck.color);rear.mesh.rotation.y=Math.PI;
    // Vents, extraction unit, water tank and warm serving-window details.
    box(g,-1.4,2.97,-.25,1.2,.3,.8,'#a5aaa0',true);tube(g,-2.25,3.05,-.45,.18,.65,'#a5aaa0',true);
    for(let i=0;i<5;i++)box(g,-2.5+i*.16,.9,1.235,.055,.35,.03,'#723f35');
    for(let i=0;i<3;i++){
      const x=-1.7+i*.5;tube(g,x,1.47,1.48,.2,.035,'#f3e5c5');
      if(index){tube(g,x,1.53,1.48,.16,.1,'#cba87a');for(let j=0;j<3;j++){ball(g,x-.09+j*.085,1.63,1.48,.055,.07,.055,'#e4d2a6');box(g,x-.08+j*.085,1.69,1.48,.02,.02,.07,'#ae8e5a');}}
      else {ball(g,x,1.58,1.48,.15,.13,.055,'#d6a754');for(let j=0;j<5;j++)ball(g,x-.11+j*.055,1.67,1.48,.04,.025,.05,j%2?'#8f5635':'#79904d');}
      cup(g,.2+i*.2,1.53,1.53);
    }
    for(let i=0;i<3;i++){tube(g,-2.4+i*.17,1.63,1.04,.045,.28,['#ad4a31','#719453','#d6b450'][i]);tube(g,-2.4+i*.17,1.8,1.04,.022,.06,'#e5dcc1');}
    box(g,-1.3,1.82,-.6,2.7,.08,.38,'#b5c0af',true);for(let i=0;i<7;i++)tube(g,-2.35+i*.32,2.01,-.6,.085,.3,i%2?'#d5c9a9':'#7c8d6b');
    box(g,-.8,2.38,1.26,3.6,.035,.055,'#ffd482');
    // A-frame menu stays against the truck, outside the clear center lane.
    const menu=new T.Group();menu.position.set(-2.63,0,1.65);g.add(menu);
    for(const x of [-.55,.55]){const leg=box(menu,x,.75,0,.06,1.5,.08,'#af8058');leg.rotation.x=-.1;}
    for(const y of [.2,1.56])box(menu,0,y,.08,1.18,.06,.08,'#af8058');foodPoster(menu,index);
    // Vendor is a fictional neutral stylized character, not a real operator.
    ball(g,-1,2.09,1.04,.19,.23,.17,index?'#ac7858':'#d1a27a');box(g,-1,1.7,1.04,.48,.42,.25,'#e8dcc2');box(g,-1,2.3,1.04,.44,.11,.36,truck.accent);
    box(g,-1,1.73,1.172,.3,.32,.025,truck.color);for(const x of [-1.13,-.87])box(g,x,1.91,1.173,.035,.13,.03,truck.color);
    for(const x of [-1.22,-.78]){box(g,x,1.73,1.08,.13,.2,.16,'#e8dcc2');ball(g,x,1.62,1.22,.07,.06,.07,index?'#ac7858':'#d1a27a');}
    for(const x of [-1.065,-.935])ball(g,x,2.12,1.204,.018,.022,.012,'#3d3630');
  });

  const station=new T.Group();station.name='tbpn-street-desk';station.position.set(TBPN_DESK.x,0,TBPN_DESK.z);station.rotation.y=TBPN_DESK.rotation;staticRoot.add(station);
  TBPN_HOSTS.forEach(host=>{
    box(station,host.anchor.x,host.anchor.y-host.support.height/2,host.anchor.z,host.support.width,host.support.height,host.support.depth,'#33464d',true);
    label(station,[host.name],host.nameplate.x,host.nameplate.y,host.nameplate.z,host.nameplate.width,host.nameplate.height,'#f8eedc','#223d50');
  });
  box(station,0,.15,0,9.2,.2,3.05,'#28353f');box(station,0,.28,1.3,8.8,.04,.18,'#bd6046');
  // Open-sided truss set, no solid roof to hide the performers from the camera.
  for(const x of [-4.4,4.4]){box(station,x,1.85,-1.3,.13,3.55,.13,'#9da8a8',true);box(station,x,3.57,0,.13,.13,2.7,'#9da8a8',true);for(let y=.5;y<3.3;y+=.65)beam(station,new T.Vector3(x,y,-1.4),new T.Vector3(x,y+.5,-1.2),.035,'#53646c');}
  box(station,0,3.57,-1.3,8.9,.16,.16,'#9da8a8',true);
  box(station,0,2.15,-1.38,7.9,2.45,.13,'#172938');
  // Original vector served by TBPN's official homepage, bundled locally.
  // One shared texture/material; no live broadcast or remote runtime request.
  const stationLogo=new T.TextureLoader().load('/assets/station/tbpn-logo.svg');
  stationLogo.name='tbpn-official-wordmark';stationLogo.colorSpace=T.SRGBColorSpace;stationLogo.anisotropy=4;textures.add(stationLogo);
  const stationLogoMaterial=new T.MeshBasicMaterial({map:stationLogo,transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false});materials.add(stationLogoMaterial);
  function stationMark(g:T.Object3D,x:number,y:number,z:number,width:number,rotation=0){
    const geometry=new T.PlaneGeometry(width,width*283/1396);geometries.add(geometry);
    const mesh=new T.Mesh(geometry,stationLogoMaterial);mesh.name='tbpn-official-wordmark';mesh.position.set(x,y,z);mesh.rotation.y=rotation;g.add(mesh);return mesh;
  }
  stationMark(station,0,2.64,-1.29,4.8);
  stationMark(station,0,2.64,-1.46,4.8,Math.PI);
  box(station,0,1.2,.58,5.3,.95,.85,'#223d50');box(station,0,1.71,.55,5.6,.14,1.06,'#c1ad8b');
  stationMark(station,0,1.28,1.017,2.3);
  const tally=label(station,['LOCAL SET'],3.2,2.65,-1.27,1.2,.55,'#dce4d5','#315d59');
  // Two microphones, headphones, monitor and desk cards.
  for(const x of [-1.4,1.4]){tube(station,x,1.82,.55,.15,.035,'#152532',true);beam(station,new T.Vector3(x,1.83,.55),new T.Vector3(x+.2,2.16,.35),.035,'#172938');ball(station,x+.2,2.17,.35,.09,.14,.1,'#182b36');cup(station,x+.45,1.88,.6,'#f3e9d1');}
  box(station,0,1.89,.34,.7,.33,.05,'#142834');label(station,['LOCAL ONLY'],0,1.9,.372,.62,.2,'#dbe6cb','#142834');
  // Camera tripods sit outside the join spot, keeping approach unobstructed.
  for(const x of [-4.2,4.2]){
    const camera=new T.Group();camera.position.set(x,.08,3.05);station.add(camera);
    for(let a=0;a<3;a++){const angle=a*Math.PI*2/3;beam(camera,new T.Vector3(Math.sin(angle)*.38,0,Math.cos(angle)*.38),new T.Vector3(0,1.37,0),.045,'#293c49');}
    box(camera,0,1.64,0,.55,.35,.6,'#25333d');box(camera,0,1.62,-.4,.25,.25,.23,'#15242d');box(camera,.4,1.7,.05,.28,.27,.045,'#182936');stationMark(camera,0,1.66,.305,.46);
  }
  // String bulbs across the food side of the street, not over the hall entrance.
  beam(staticRoot,new T.Vector3(4,4,-5.9),new T.Vector3(12.2,4,-5.9),.035,'#514a40');
  for(let i=0;i<10;i++){const x=4.4+i*.8;box(staticRoot,x,3.9,-5.9,.025,.2,.025,'#514a40');ball(staticRoot,x,3.77,-5.9,.075,.11,.075,'#f8cc78');}

  const nameplates:T.Sprite[]=[];
  const people:{spec:PedestrianSpec;group:T.Group;legs:T.Group[];arm:T.Group;collider:ReturnType<typeof humanBodyObstacle>;pedestrianIndex?:number;routeTime:number}[]=[];
  const personWorldPosition=new T.Vector3(),personWorldForward=new T.Vector3();
  function updatePersonCollider(group:T.Group,collider:ReturnType<typeof humanBodyObstacle>,scale:number){
    group.getWorldPosition(personWorldPosition);group.getWorldDirection(personWorldForward);
    Object.assign(collider,humanBodyObstacle(personWorldPosition,Math.atan2(personWorldForward.x,personWorldForward.z),streetBodyFootprint(scale)));
  }
  function person(spec:PedestrianSpec,container:T.Object3D=dynamicRoot,pedestrianIndex?:number){
    const initialPose=pedestrianIndex===undefined?{x:spec.x,z:spec.z,yaw:spec.yaw??0}:pedestrianPose(spec,0,pedestrianIndex);
    const g=new T.Group();g.name=spec.id;g.scale.setScalar(spec.height);g.position.set(initialPose.x,0,initialPose.z);g.rotation.y=initialPose.yaw;container.add(g);
    box(g,0,1.13,0,.5,.63,.3,spec.shirt);ball(g,0,1.7,0,.22,.25,.21,spec.skin);tube(g,0,1.47,0,.085,.18,spec.skin);
    // Shoes and hinged legs let walkers actually step rather than slide.
    const legs:T.Group[]=[];for(const x of [-.145,.145]){const pivot=new T.Group();pivot.position.set(x,.82,0);g.add(pivot);box(pivot,0,-.32,0,.21,.65,.22,spec.trousers);box(pivot,0,-.67,.055,.23,.11,.35,'#ede4cf');legs.push(pivot);}
    const arm=new T.Group();arm.position.set(-.34,1.38,0);g.add(arm);box(arm,0,-.19,0,.16,.43,.18,spec.shirt);ball(arm,0,-.46,0,.075,.095,.075,spec.skin);
    box(g,.34,1.17,0,.16,.44,.18,spec.shirt);ball(g,.34,.9,0,.075,.095,.075,spec.skin);
    if(spec.style==='cap'){ball(g,0,1.87,-.02,.235,.12,.22,spec.hair);box(g,0,1.87,.21,.33,.045,.23,spec.hair);}
    else if(spec.style==='bun'){ball(g,0,1.86,-.04,.23,.12,.22,spec.hair);ball(g,0,1.99,-.13,.12,.12,.12,spec.hair);}
    else if(spec.style==='bob'){ball(g,0,1.86,-.05,.24,.12,.22,spec.hair);box(g,0,1.68,-.15,.43,.32,.16,spec.hair);}
    else for(let i=0;i<5;i++)ball(g,Math.sin(i*1.5)*.14,1.87+(i%2)*.06,Math.cos(i*1.5)*.11,.12,.12,.12,spec.hair);
    if(spec.accessory==='bag'){box(g,.08,1.2,-.22,.39,.46,.2,'#bf9a6d');box(g,.19,1.27,.17,.06,.57,.035,'#bf9a6d');}
    if(spec.accessory==='cup'){arm.rotation.x=-.9;cup(arm,0,-.42,.13);}
    if(spec.accessory==='headphones'){for(const x of [-.23,.23])ball(g,x,1.73,0,.055,.115,.09,'#243a49');box(g,0,1.95,0,.43,.045,.065,'#243a49');}
    if(spec.name){const nameplate=createNameplate(spec.name);nameplates.push(nameplate);g.add(nameplate);}
    const collider=humanBodyObstacle(initialPose,initialPose.yaw,streetBodyFootprint(spec.height));
    people.push({spec,group:g,legs,arm,collider,pedestrianIndex,routeTime:0});return g;
  }
  PEDESTRIANS.forEach((spec,index)=>person(spec,dynamicRoot,index));
  const defaultHostAvatarFactory:TBPNHostAvatarFactory=(_host,index)=>{
    const avatar=createProceduralAvatar({
      color:'#ed6835',label:'',
      createHead:(parent,head)=>shape(parent,playerHeadGeometry,head.position[0],head.position[1],head.position[2],head.radius,head.radius,head.radius,'#cda985'),
      createBox:(parent,position,size,color,shadow)=>{const mesh=box(parent,position[0],position[1],position[2],size[0],size[1],size[2],color);mesh.castShadow=shadow;return mesh;},
      createLabel:(parent,text,color,shape)=>{const mesh=label(parent,[text],shape.position[0],shape.position[1],shape.position[2],shape.size[0],shape.size[1],'#fff9ef',color).mesh;mesh.visible=false;return mesh;},
    });
    const parts=avatar.userData.avatarParts as {shirtMeshes:T.Mesh[]};
    const arm=parts.shirtMeshes[1];
    return {root:avatar,update:(time,joined)=>{arm.rotation.z=-.1+Math.sin(time*1.7+index)*.08+(joined?-.4:0);}};
  };
  const hostSlots=createTBPNHosts(dynamicRoot,hostAvatarFactory??defaultHostAvatarFactory);

  // Collapse static primitives to one instanced draw per material/geometry pair.
  staticRoot.updateMatrixWorld(true);root.updateMatrixWorld(true);
  people.forEach(({group,collider,spec})=>updatePersonCollider(group,collider,spec.height));
  const batches=new Map<string,{geometry:T.BufferGeometry;material:T.Material;meshes:T.Mesh[]}>();
  const remove:T.Mesh[]=[];staticRoot.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material)||![cube,sphere,cylinder].includes(o.geometry))return;const key=o.geometry.uuid+o.material.uuid;let batch=batches.get(key);if(!batch){batch={geometry:o.geometry,material:o.material,meshes:[]};batches.set(key,batch);}batch.meshes.push(o);remove.push(o);});
  const inverse=new T.Matrix4().copy(root.matrixWorld).invert();
  for(const batch of batches.values()){const instanced=new T.InstancedMesh(batch.geometry,batch.material,batch.meshes.length);batch.meshes.forEach((m,i)=>instanced.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld)));instanced.castShadow=true;instanced.receiveShadow=true;staticRoot.add(instanced);instances.push(instanced);}
  remove.forEach(m=>m.removeFromParent());

  const dock=document.createElement('aside');dock.className='streetlife-dock';dock.hidden=true;dock.setAttribute('aria-label','TBPN fictional street desk');
  const button=document.createElement('button');button.type='button';
  dock.append(button);host.appendChild(dock);
  let joined=false,available=false,disposed=false,wasActive=false,simulationTime=0,lastTime:number|null=null;
  function setJoined(value:boolean){
    joined=value;button.textContent=value?'Leave':'Join';button.setAttribute('aria-label',value?'Leave fictional TBPN street desk':'Join fictional TBPN street desk');
    tally.set([value?'YOUR TAKE':'LOCAL SET']);
  }
  function interact(){if(!available||disposed)return;setJoined(!joined);}
  button.addEventListener('click',interact);setJoined(false);
  const obstacles=streetLifeObstacleList(people.map(({collider})=>collider));
  return {
    root,interact,obstacles,
    update(time:number,position:StreetPoint,active:boolean){
      if(disposed)return;
      // Freeze scenery when paused, and never advance it by a hidden-tab jump.
      const deltaTime=lastTime!==null&&active&&wasActive?Math.max(0,Math.min(time-lastTime,.1)):0;
      simulationTime+=deltaTime;lastTime=time;wasActive=active;
      available=active&&canJoinStreetDesk(position);dock.hidden=!available;
      if(!active||!canJoinStreetDesk(position)){if(joined)setJoined(false);}
      people.forEach((person,i)=>{
        const {spec,group,legs,arm,collider,pedestrianIndex}=person,index=pedestrianIndex??i;
        if(pedestrianIndex!==undefined)person.routeTime=advancePedestrianTime(spec,person.routeTime,deltaTime,pedestrianIndex,position);
        const routeTime=pedestrianIndex===undefined?simulationTime:person.routeTime;
        const pose=pedestrianPose(spec,routeTime,index);group.position.set(pose.x,0,pose.z);group.rotation.y=pose.yaw;
        if(pedestrianIndex===undefined)updatePersonCollider(group,collider,spec.height);
        else Object.assign(collider,pedestrianBodyObstacleAt(spec,routeTime,pedestrianIndex));
        if(pose.walking){const step=Math.sin(simulationTime*5+i)*.4;legs[0].rotation.x=step;legs[1].rotation.x=-step;arm.rotation.x=-step*.7;}
      });
      hostSlots.update(simulationTime,joined);
    },
    dispose(){if(disposed)return;disposed=true;button.removeEventListener('click',interact);dock.remove();hostSlots.dispose();nameplates.forEach(disposeNameplate);root.removeFromParent();instances.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());},
  };
}
