import {FOOD_TRUCKS,PEDESTRIANS,TBPN_DESK,canJoinStreetDesk,type StreetPoint} from './streetLifeData';

type Point = {x:number;y:number;z:number};
type Bounds = {min:Point;max:Point};
const CLEARANCE=.3,MIN_BOOM=3;
// The TBPN back panel is at desk.z+1.38, while the producer stands at z=5.
// At the east-side player waypoint, the panel and producer are *beside* the
// focus ray, not intersecting it. Moving the camera just north of the panel
// places both behind/outside the frustum without hiding either object.
const EAST_FRAME_CAMERA_Z=TBPN_DESK.z+1;
const edgeWeight=(distance:number,hold:number,outer:number)=>{
  const t=Math.max(0,Math.min(1,(outer-distance)/(outer-hold)));
  return t*t*(3-2*t);
};
// Camera-only visual envelopes, not movement colliders. The same conservative
// truck bounds contain the procedural awning/roof and the approved local GLB.
// Include the stationary lunch queue so retracting out of a truck cannot put
// the camera immediately behind an enlarged pedestrian's head instead.
const occluders:readonly Bounds[]=[
  ...FOOD_TRUCKS.map(truck=>({
    min:{x:truck.x-3.5,y:0,z:truck.z-1.5},
    max:{x:truck.x+3.5,y:4,z:truck.z+2.2},
  })),
  ...PEDESTRIANS.filter(person=>!person.route).map(person=>({
    min:{x:person.x-.5,y:0,z:person.z-.45},
    max:{x:person.x+.5,y:2.1*person.height,z:person.z+.45},
  })),
].map(bounds=>({
  min:{x:bounds.min.x-CLEARANCE,y:bounds.min.y-CLEARANCE,z:bounds.min.z-CLEARANCE},
  max:{x:bounds.max.x+CLEARANCE,y:bounds.max.y+CLEARANCE,z:bounds.max.z+CLEARANCE},
}));
const axes=['x','y','z'] as const;

/** First entry on the focus-to-camera segment; null for a miss or a focus
 * already inside an envelope (there is no safe retraction in that case). */
function entry(focus:Readonly<Point>,camera:Readonly<Point>,bounds:Bounds):number|null {
  if(axes.every(axis=>focus[axis]>=bounds.min[axis]&&focus[axis]<=bounds.max[axis]))return null;
  let near=0,far=1;
  for(const axis of axes){
    const delta=camera[axis]-focus[axis];
    if(Math.abs(delta)<1e-10){
      if(focus[axis]<bounds.min[axis]||focus[axis]>bounds.max[axis])return null;
      continue;
    }
    const a=(bounds.min[axis]-focus[axis])/delta,b=(bounds.max[axis]-focus[axis])/delta;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    if(near>far)return null;
  }
  return near;
}

/** Apply only on the street, after smoothing and the shared camera resolver,
 * before lookAt. Mutates only the camera point; preserves the desired orbit's
 * direction, focus, controls, projection and every scenery/asset resource.
 * Tight tangencies that would require a boom under three metres stay with
 * the core resolver rather than creating another head-filling view. */
export function resolveTBPNCamera(camera:Point,focus:Readonly<Point>,player:StreetPoint):boolean {
  const nearJoin=canJoinStreetDesk(player);
  // Limit the peripheral framing correction to the documented east-side
  // approach. In other areas the shared orbit must remain unchanged.
  // Ease the framing change at the edge of this tiny approach corridor so
  // walking across it cannot instantly jump the camera by several metres.
  const eastWeight=edgeWeight(Math.abs(player.x-(TBPN_DESK.x+5)),.2,.9)
    *edgeWeight(Math.abs(player.z-(TBPN_DESK.join.z+.8)),.15,.9);
  if(!nearJoin&&eastWeight===0)return false;
  let fraction=1;
  if(nearJoin){
    for(const bounds of occluders){
      const hit=entry(focus,camera,bounds);
      if(hit!==null)fraction=Math.min(fraction,hit);
    }
  }
  if(eastWeight>0&&focus.z<EAST_FRAME_CAMERA_Z&&camera.z>EAST_FRAME_CAMERA_Z){
    const framed=(EAST_FRAME_CAMERA_Z-focus.z)/(camera.z-focus.z);
    const horizontal=Math.hypot(camera.x-focus.x,camera.z-focus.z);
    // Keep the core street-bound horizontal clearance even as the player
    // approaches the set too closely to fit fully north of the back panel.
    // Blend from the desired orbit toward the safe limit at corridor edges.
    if(horizontal>=3.4){
      const safe=Math.max(framed,3.4/horizontal);
      fraction=Math.min(fraction,1-eastWeight*(1-safe));
    }
  }
  const distance=Math.hypot(camera.x-focus.x,camera.y-focus.y,camera.z-focus.z);
  if(fraction>=1-1e-10||distance*fraction<MIN_BOOM)return false;
  for(const axis of axes)camera[axis]=focus[axis]+(camera[axis]-focus[axis])*fraction;
  return true;
}
