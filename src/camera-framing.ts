type CameraBounds = {x:number;minZ:number;maxZ:number;minX?:number;maxX?:number};
type CameraPoint = {x:number;z:number};
type PosterBooth = {x:number;z:number;floorY:number;standOffsetZ:number;standDepth:number};
type PosterFocus = {x:number;y:number;z:number};

/** Slide a collapsed boom along a room boundary, instead of inside the head.
 * Stored orbit angles and movement/shell bounds remain untouched. */
export function fitOrbitToBounds(camera:CameraPoint,focus:CameraPoint,bounds:CameraBounds,yaw:number,minRadius=4){
  const minX=bounds.minX??-bounds.x,maxX=bounds.maxX??bounds.x;
  camera.x=Math.max(minX,Math.min(maxX,camera.x));
  camera.z=Math.max(bounds.minZ,Math.min(bounds.maxZ,camera.z));
  if(Math.hypot(camera.x-focus.x,camera.z-focus.z)>=minRadius)return;
  for(let step=0;step<=16;step++)for(let side=0;side<(step===0?1:2);side++){
    const angle=yaw+step*Math.PI/16*(side===0?1:-1);
    const x=focus.x+Math.sin(angle)*minRadius,z=focus.z+Math.cos(angle)*minRadius;
    if(x < minX-1e-8||x > maxX+1e-8||z < bounds.minZ-1e-8||z > bounds.maxZ+1e-8)continue;
    camera.x=Math.max(minX,Math.min(maxX,x));camera.z=Math.max(bounds.minZ,Math.min(bounds.maxZ,z));return;
  }
}

export function companyPosterFocus(booth:PosterBooth):PosterFocus{
  return {x:booth.x,y:booth.floorY+2.35,z:booth.z+booth.standOffsetZ+booth.standDepth/2+.03};
}

export function companyPosterFocusForCollapsedOrbit(booth:PosterBooth,player:CameraPoint,bounds:CameraBounds,yaw:number,elevation:number,zoom:number):PosterFocus|null{
  const radius=Math.cos(elevation)*zoom;
  const camera={x:player.x+Math.sin(yaw)*radius,z:player.z+Math.cos(yaw)*radius};
  const minX=bounds.minX??-bounds.x,maxX=bounds.maxX??bounds.x;
  camera.x=Math.max(minX,Math.min(maxX,camera.x));
  camera.z=Math.max(bounds.minZ,Math.min(bounds.maxZ,camera.z));
  fitOrbitToBounds(camera,player,bounds,yaw);
  if(Math.hypot(camera.x-player.x,camera.z-player.z)>4.000001)return null;
  return companyPosterFocus(booth);
}
