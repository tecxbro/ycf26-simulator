export const CAMERA_ELEVATION={min:.10,max:1.15};
export const INITIAL_STREET_VIEW={yaw:1,elevation:.30,zoom:12,fov:48};
export function acceptsWorldKey(target:EventTarget|null,key:string,paused:boolean){
  if(paused)return false;
  const element=target as Element|null;
  if(typeof element?.closest!=='function')return true;
  if(element.closest('input,textarea,select,[contenteditable="true"]'))return false;
  return !element.closest('button,a')||['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(key.toLowerCase());
}
export function orbitAngles(yaw:number,elevation:number,dx:number,dy:number){
  return {yaw:yaw-dx*.006,elevation:Math.max(CAMERA_ELEVATION.min,Math.min(CAMERA_ELEVATION.max,elevation+dy*.004))};
}
export function isOrbitDragStarted(dx:number,dy:number){
  return Math.hypot(dx,dy)>=8;
}
// The threshold is rearmed only after leaving the doorway, not by a timer.
export function doorStep(distance:number,armed:boolean,active:boolean){
  return {cross:active&&armed&&distance<1.8,armed:armed||distance>3.8};
}
type StreetPoint={x:number;z:number};
type EntranceGate={approach:StreetPoint;outward:StreetPoint;halfWidth:number};
// Require actual movement through the door-facing plane, within its lateral width.
export function crossedVenueEntrance(before:StreetPoint,after:StreetPoint,gate:EntranceGate,armed:boolean,active:boolean){
  if(!armed||!active)return false;
  const {approach,outward,halfWidth}=gate;
  const from=(before.x-approach.x)*outward.x+(before.z-approach.z)*outward.z;
  const to=(after.x-approach.x)*outward.x+(after.z-approach.z)*outward.z;
  if(from<0||to>0||from<=to)return false;
  const crossingFraction=from/(from-to);
  const crossingX=before.x+(after.x-before.x)*crossingFraction;
  const crossingZ=before.z+(after.z-before.z)*crossingFraction;
  const lateral=(crossingX-approach.x)*outward.z-(crossingZ-approach.z)*outward.x;
  return Math.abs(lateral)<=halfWidth;
}
export function doorArmedAfterTransition(portalId:string){
  return portalId==='yc-560-entry'||portalId==='yc-560-exit';
}
export function advanceArrivalClock(time:number,frameElapsed:number,paused:boolean){
  return paused?time:time+Math.max(0,frameElapsed);
}
export function canAcceptWorldInput(paused:boolean,arrivalActive:boolean,arrivalAcknowledged:boolean){
  return !paused&&!arrivalActive&&arrivalAcknowledged;
}
export function shouldReportWorldState(report:number,arrivalActive:boolean,previousArrivalActive:boolean){
  return report>.12||arrivalActive!==previousArrivalActive;
}
export function arrivalFrame(time:number,reduced:boolean){
  if(reduced)return {playerY:0,handY:3.5,visible:time<.9,active:time<.9,release:1};
  const t=Math.min(1,time/1.5),ease=t*t*(3-2*t),release=Math.max(0,Math.min(1,(time-1.5)/.4));
  return {playerY:10*(1-ease),handY:3.5+10*(1-ease)+Math.max(0,time-1.9)**2*18,visible:time<3,active:time<1.9,release};
}
