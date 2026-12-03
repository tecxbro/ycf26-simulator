import { collides } from './data';
import { humanBodyObstacle, streetBodyFootprint, type HumanBodyObstacle } from './human-collision';

/** Original scenery placements, in the snapshot's street coordinate system. */
export type StreetPoint = {x:number; z:number};
export type StreetObstacle = StreetPoint & {w:number; d:number};
export const FOOD_TRUCKS = [
  {id:'little-tortilla', name:'LITTLE TORTILLA', subtitle:'TACOS / AGUA FRESCA', x:8, z:-4.55, color:'#bd593b', accent:'#f0c660'},
  {id:'steam-window', name:'STEAM WINDOW', subtitle:'DUMPLINGS / NOODLES', x:22, z:-4.55, color:'#397d73', accent:'#e8b075'},
] as const;
export const TBPN_DESK = {x:9,z:4.45,rotation:Math.PI,join:{x:9,z:1.2}} as const;
export const STREET_LIFE_OBSTACLES:StreetObstacle[] = [
  ...FOOD_TRUCKS.map(t=>({x:t.x,z:t.z,w:6.7,d:2.75})),
  {x:TBPN_DESK.x,z:TBPN_DESK.z,w:9.4,d:3.15},
  {x:4.8,z:1.4,w:.7,d:.7}, {x:13.2,z:1.4,w:.7,d:.7},
];
export type PedestrianSpec = {
  id:string; x:number; z:number; shirt:string; trousers:string; skin:string;
  hair:string; style:'cap'|'curls'|'bob'|'bun'; accessory:'bag'|'cup'|'headphones'|'none';
  height:number; name?:string; route?:{x:number;z:number}; yaw?:number;
};
/** Street characters and their walking routes. */
export const PEDESTRIANS:readonly PedestrianSpec[] = [
  {id:'ochre-walker',name:'Mira',x:-25,z:-8.7,shirt:'#d4a14c',trousers:'#3c4858',skin:'#8d543d',hair:'#242b31',style:'curls',accessory:'bag',height:1.02,route:{x:-7,z:-8.7}},
  {id:'lilac-walker',name:'Adrian',x:2,z:8.65,shirt:'#a08eb6',trousers:'#3c4c40',skin:'#e2ae82',hair:'#653f2c',style:'bun',accessory:'headphones',height:.93,route:{x:28,z:8.65}},
  {id:'blue-walker',name:'Riley',x:36,z:-8.6,shirt:'#658bb4',trousers:'#5b4a40',skin:'#b77651',hair:'#292c30',style:'cap',accessory:'none',height:1.06,route:{x:48,z:-8.6}},
  {id:'olive-walker',name:'Jules',x:9,z:-7.65,shirt:'#82905f',trousers:'#34483f',skin:'#c89673',hair:'#302922',style:'cap',accessory:'bag',height:1.03,route:{x:19,z:-7.65}},
  {id:'rust-walker',name:'Nico',x:-46,z:-7.6,shirt:'#b56852',trousers:'#3e4554',skin:'#82543f',hair:'#2c2928',style:'curls',accessory:'none',height:.98,route:{x:-35,z:-7.6}},
  {id:'sage-walker',name:'Tess',x:-18,z:7.5,shirt:'#708e81',trousers:'#4e555f',skin:'#bd8b65',hair:'#5a3d33',style:'bob',accessory:'cup',height:1.01,route:{x:-7,z:7.5}},
  {id:'coral-walker',name:'Sam',x:34,z:7.55,shirt:'#cf8573',trousers:'#344854',skin:'#b48163',hair:'#442b24',style:'bun',accessory:'none',height:.98,route:{x:47,z:7.55}},
  {id:'taco-friend-one',x:6.5,z:-1.9,shirt:'#e1ac6f',trousers:'#4e5957',skin:'#674433',hair:'#29272b',style:'bob',accessory:'cup',height:.96,yaw:-.5},
  {id:'taco-friend-two',x:8.2,z:-1.6,shirt:'#7c92ab',trousers:'#3a424b',skin:'#d4a17b',hair:'#584335',style:'curls',accessory:'bag',height:1.05,yaw:2.5},
  {id:'dumpling-friend',x:21.4,z:-1.9,shirt:'#be8a9a',trousers:'#364a4f',skin:'#8c593f',hair:'#28272e',style:'bun',accessory:'cup',height:1,yaw:Math.PI},
  {id:'desk-producer',x:15.8,z:5,shirt:'#455b7f',trousers:'#36444c',skin:'#d7a57d',hair:'#594337',style:'cap',accessory:'headphones',height:1.01,yaw:-Math.PI/2},
  {id:'street-neighbor',x:-21,z:7.9,shirt:'#859867',trousers:'#51483d',skin:'#ad7554',hair:'#c3bdab',style:'bob',accessory:'bag',height:.95,yaw:.6},
] as const;
export function canJoinStreetDesk(position:StreetPoint) {
  return Math.hypot(position.x-TBPN_DESK.join.x,position.z-TBPN_DESK.join.z)<=3;
}
/** Out-and-back with no random state: same route on every visit and frame rate. */
export function pedestrianPose(person:PedestrianSpec,seconds:number,index=0) {
  if(!person.route)return {x:person.x,z:person.z,yaw:person.yaw??0,walking:false};
  const dx=person.route.x-person.x,dz=person.route.z-person.z,length=Math.hypot(dx,dz);
  if(!length)return {x:person.x,z:person.z,yaw:0,walking:false};
  const distance=((Math.max(0,seconds)*.65+index*2.3)%(length*2));
  const forward=distance<length, progress=(forward?distance:length*2-distance)/length;
  return {x:person.x+dx*progress,z:person.z+dz*progress,yaw:Math.atan2(dx,dz)+(forward?0:Math.PI),walking:true};
}

export function pedestrianBodyObstacleAt(person:PedestrianSpec,seconds:number,index=0) {
  const pose=pedestrianPose(person,seconds,index);
  return humanBodyObstacle(pose,pose.yaw,streetBodyFootprint(person.height));
}

export function advancePedestrianTime(person:PedestrianSpec,seconds:number,delta:number,index:number,playerPosition:StreetPoint) {
  const candidate=seconds+delta;
  return collides(playerPosition.x,playerPosition.z,[pedestrianBodyObstacleAt(person,candidate,index)])?seconds:candidate;
}

export function streetLifeObstacleList(humans:readonly HumanBodyObstacle[]) {
  return [...STREET_LIFE_OBSTACLES.map(obstacle=>({...obstacle})),...humans];
}
