import {STREET_ENTRANCES} from './dogpatch-street';
import {HALL_BOUNDS,HALL_CAMERA_BOUNDS} from './hall-layout';
import {HALL_SPAWN,HALL_EXIT} from './data';
import {crossedVenueEntrance} from './navigation';

export type InteriorVenueId='yc-560'|'yc-580'|'iron-works';
export type VenueId='street'|InteriorVenueId;
export type VenuePoint={x:number;z:number};
export type VenueBounds={x:number;minZ:number;maxZ:number;minX?:number;maxX?:number};
export type VenueTransition={venueId:VenueId;spawn:VenuePoint;portalId:string};
export type InteriorVenue={
  id:InteriorVenueId;label:string;spawn:VenuePoint;exit:VenuePoint;
  movementBounds:VenueBounds;cameraBounds:VenueBounds;
  exitGate?:{approach:VenuePoint;outward:VenuePoint;halfWidth:number};
};
export const VENUE_LABELS:Record<VenueId,string>={
  street:'20th Street','yc-560':'560 / YC','yc-580':'580 / YC','iron-works':'555 / Iron Works'
};
const entranceKeys={'yc-560':'yc560','yc-580':'yc580','iron-works':'ironworks555'} as const;
export function streetEntranceForVenue(id:InteriorVenueId){return STREET_ENTRANCES[entranceKeys[id]];}
export const IRON_WORKS_VENUE:InteriorVenue={
  id:'iron-works',label:VENUE_LABELS['iron-works'],spawn:HALL_SPAWN,exit:HALL_EXIT,
  movementBounds:HALL_BOUNDS,cameraBounds:HALL_CAMERA_BOUNDS
};


function transitionThroughDoor(current:VenueId,venue:InteriorVenue):VenueTransition{
  return current==='street'
    ? {venueId:venue.id,spawn:{...venue.spawn},portalId:`${venue.id}-entry`}
    : {venueId:'street',spawn:{...streetEntranceForVenue(venue.id).return},portalId:`${venue.id}-exit`};
}

export function interactWithYc580Door(
  current:VenueId,position:VenuePoint,venues:readonly InteriorVenue[],
):VenueTransition|undefined{
  if(current!=='street'&&current!=='yc-580')return;
  const venue=venues.find(candidate=>candidate.id==='yc-580');
  if(!venue)return;
  const door=current==='street'?streetEntranceForVenue(venue.id).approach:venue.exit;
  if(Math.hypot(position.x-door.x,position.z-door.z)<3)return transitionThroughDoor(current,venue);
}

function reachedYc580FromTheSide(before:VenuePoint,after:VenuePoint){
  const {approach,halfWidth}=STREET_ENTRANCES.yc580;
  return after.z<=approach.z
    && Math.abs(before.x-approach.x)>halfWidth
    && Math.abs(after.x-approach.x)<=halfWidth;
}

// Only supplied, available scene definitions participate: no wrong-room fallback.
export function venueCrossing(
  current:VenueId,before:VenuePoint,after:VenuePoint,armed:boolean,active:boolean,
  venues:readonly InteriorVenue[]
):VenueTransition|undefined{
  if(current==='street'){
    for(const venue of venues){
      const crossed=crossedVenueEntrance(before,after,streetEntranceForVenue(venue.id),armed,active);
      const approachedFromSide=venue.id==='yc-580'&&armed&&active&&reachedYc580FromTheSide(before,after);
      if(crossed||approachedFromSide)return transitionThroughDoor(current,venue);
    }
    return;
  }
  const venue=venues.find(v=>v.id===current);
  if(!venue)return;
  const gate=venue.exitGate??{approach:venue.exit,outward:{x:0,z:-1},halfWidth:2.5};
  if(crossedVenueEntrance(before,after,gate,armed,active))return transitionThroughDoor(current,venue);
}
