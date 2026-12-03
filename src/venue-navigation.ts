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

// Only supplied, available scene definitions participate: no wrong-room fallback.
export function venueCrossing(
  current:VenueId,before:VenuePoint,after:VenuePoint,armed:boolean,active:boolean,
  venues:readonly InteriorVenue[]
):VenueTransition|undefined{
  if(current==='street'){
    for(const venue of venues){
      if(crossedVenueEntrance(before,after,streetEntranceForVenue(venue.id),armed,active)){
        return {venueId:venue.id,spawn:{...venue.spawn},portalId:`${venue.id}-entry`};
      }
    }
    return;
  }
  const venue=venues.find(v=>v.id===current);
  if(!venue)return;
  const gate=venue.exitGate??{approach:venue.exit,outward:{x:0,z:-1},halfWidth:2.5};
  if(crossedVenueEntrance(before,after,gate,armed,active)){
    return {venueId:'street',spawn:{...streetEntranceForVenue(current).return},portalId:`${current}-exit`};
  }
}
