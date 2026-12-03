import {streetEntranceForVenue} from './venue-navigation';
import type {InteriorVenue,InteriorVenueId,VenueId,VenuePoint} from './venue-navigation';

export type DoorwayMarker={venueId:InteriorVenueId;kind:'entry'|'exit';position:VenuePoint};

export function doorwayMarkersForPlace(place:VenueId,venues:readonly InteriorVenue[]):DoorwayMarker[]{
  if(place==='street')return venues.map(venue=>({venueId:venue.id,kind:'entry',position:{...streetEntranceForVenue(venue.id).door}}));
  const venue=venues.find(candidate=>candidate.id===place);
  if(!venue)return [];
  return [{venueId:venue.id,kind:'exit',position:{...(venue.exitGate?.approach??venue.exit)}}];
}
