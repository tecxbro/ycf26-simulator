import geography from './geography.json';

export type Point = {x:number;y:number};
export type StreetPosition = {x:number;z:number};
export const MAP_BOUNDS = geography.bounds;
export const MAP_ORIGIN = geography.origin;
const metersPerLatitude = 111320;
const metersPerLongitude = metersPerLatitude*Math.cos(MAP_ORIGIN[1]*Math.PI/180);
export function geoToMap(longitude:number, latitude:number):Point {
  return {x:(longitude-MAP_ORIGIN[0])*metersPerLongitude,y:(MAP_ORIGIN[1]-latitude)*metersPerLatitude};
}
export function mapToGeo({x,y}:Point) {
  return {longitude:MAP_ORIGIN[0]+x/metersPerLongitude,latitude:MAP_ORIGIN[1]-y/metersPerLatitude};
}
// Public footprint bounds' centers for 560 and 580. The supplied 3D scene is
// compressed: use a similarity transform, not an invented 1 world unit = 1m.
const a = geoToMap(-122.38663225,37.7607989);
const b = geoToMap(-122.38601705,37.7608313);
export const WORLD_ALIGNMENT = {
  worldAnchor:{x:-15,z:-16}, mapAnchor:a,
  metersPerUnit:Math.hypot(b.x-a.x,b.y-a.y)/29,
  rotation:Math.atan2(b.y-a.y,b.x-a.x),
};
export function worldToMap({x,z}:StreetPosition):Point {
  const {worldAnchor,mapAnchor,metersPerUnit:s,rotation:r}=WORLD_ALIGNMENT;
  const dx=x-worldAnchor.x, dz=z-worldAnchor.z;
  return {x:mapAnchor.x+s*(dx*Math.cos(r)-dz*Math.sin(r)),y:mapAnchor.y+s*(dx*Math.sin(r)+dz*Math.cos(r))};
}
// Three.js rotation.y=0 faces +z; an SVG marker at 0 degrees faces north.
export function worldHeadingToMap(heading:number):number {
  return (Math.atan2(Math.sin(heading)*Math.sin(WORLD_ALIGNMENT.rotation)+Math.cos(heading)*Math.cos(WORLD_ALIGNMENT.rotation),
    Math.sin(heading)*Math.cos(WORLD_ALIGNMENT.rotation)-Math.cos(heading)*Math.sin(WORLD_ALIGNMENT.rotation))*180/Math.PI+90+360)%360;
}
export const PLAYABLE_OUTLINE = [
  {x:-54,z:-9.4},{x:54,z:-9.4},{x:54,z:9.3},{x:-54,z:9.3},
].map(worldToMap);
export const ENTRANCE = worldToMap({x:-12,z:8.4});
export function clampView(center:Point, width:number, aspect:number):Point {
  const [left,top,right,bottom]=MAP_BOUNDS;
  const height=width/aspect;
  return {x:Math.max(left+width/2,Math.min(right-width/2,center.x)),
    y:Math.max(top+height/2,Math.min(bottom-height/2,center.y))};
}
