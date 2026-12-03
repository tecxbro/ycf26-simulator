import type {InteriorVenueId,VenueId} from './venue-navigation';

export function yc580DoorPrompt(place:VenueId,nearby:string|null,nearbyVenueId?:InteriorVenueId){
  if(nearby!=='door'||nearbyVenueId!=='yc-580')return;
  if(place==='street')return 'Walk through to enter white 580';
  if(place==='yc-580')return 'Walk through to return to 20th Street';
}

export function yc580DoorArmedAfterTransition(previous:VenueId,next:VenueId){
  return previous==='yc-580'||next==='yc-580';
}

export function prioritizeYc580Door(place:VenueId,nearby:string|null,doorDistance:number){
  return place==='yc-580'&&doorDistance<3?'door':nearby;
}
