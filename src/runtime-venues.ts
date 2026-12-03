import {movePosition,type Obstacle} from './data';
import {IRON_WORKS_VENUE,VENUE_LABELS,type InteriorVenue,type VenueId,type VenuePoint} from './venue-navigation';
import * as YC560 from './venues/yc560-layout';
import {YC580_VENUE,floorHeightAt,moveYC580Position} from './venues/yc580';

export const RUNTIME_VENUES:readonly InteriorVenue[]=[
  {id:'yc-580',label:VENUE_LABELS['yc-580'],spawn:YC560.HALL_SPAWN,exit:YC560.HALL_EXIT,
    movementBounds:YC560.HALL_BOUNDS,cameraBounds:YC560.HALL_CAMERA_BOUNDS},
  {id:'yc-560',label:VENUE_LABELS['yc-560'],spawn:YC580_VENUE.spawn,exit:YC580_VENUE.exit,
    movementBounds:{x:Math.max(Math.abs(YC580_VENUE.movementBounds.minX),YC580_VENUE.movementBounds.maxX),minZ:YC580_VENUE.movementBounds.minZ,maxZ:YC580_VENUE.movementBounds.maxZ},
    cameraBounds:{x:Math.max(Math.abs(YC580_VENUE.cameraBounds.minX),YC580_VENUE.cameraBounds.maxX),minX:YC580_VENUE.cameraBounds.minX,maxX:YC580_VENUE.cameraBounds.maxX,minZ:YC580_VENUE.cameraBounds.minZ,maxZ:YC580_VENUE.cameraBounds.maxZ},
    exitGate:{approach:YC580_VENUE.exit,outward:{x:0,z:-1},halfWidth:1.25}},
  IRON_WORKS_VENUE,
];

export function venueFloorY(venue:VenueId,point:VenuePoint):number|null{
  return venue==='yc-560'?floorHeightAt(point.x,point.z):0;
}

export function moveInVenue(venue:VenueId,position:VenuePoint,dx:number,dz:number,obstacles:Obstacle[]):VenuePoint{
  if(venue==='yc-560')return moveYC580Position(position,dx,dz,obstacles);
  const bounds=venue==='street'?{x:54,minZ:-9.4,maxZ:9.3}:RUNTIME_VENUES.find(v=>v.id===venue)!.movementBounds;
  return movePosition(position,dx,dz,obstacles,bounds);
}
