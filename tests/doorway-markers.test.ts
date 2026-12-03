import test from 'node:test';
import assert from 'node:assert/strict';
import {doorwayMarkersForPlace} from '../src/doorway-markers';
import {streetEntranceForVenue} from '../src/venue-navigation';
import {RUNTIME_VENUES} from '../src/runtime-venues';

test('street markers sit on each available venue’s physical doorway',()=>{
  const markers=doorwayMarkersForPlace('street',RUNTIME_VENUES);
  assert.deepEqual(markers.map(marker=>marker.venueId),RUNTIME_VENUES.map(venue=>venue.id));
  for(const marker of markers){assert.equal(marker.kind,'entry');assert.deepEqual(marker.position,streetEntranceForVenue(marker.venueId).door);}
});
test('each interior shows only its own return doorway marker',()=>{
  for(const venue of RUNTIME_VENUES)assert.deepEqual(doorwayMarkersForPlace(venue.id,RUNTIME_VENUES),[{venueId:venue.id,kind:'exit',position:venue.exitGate?.approach??venue.exit}]);
});
test('missing venue modules do not advertise unavailable entry or exit doors',()=>{
  const onlyIronWorks=RUNTIME_VENUES.filter(venue=>venue.id==='iron-works');
  assert.deepEqual(doorwayMarkersForPlace('street',onlyIronWorks).map(marker=>marker.venueId),['iron-works']);
  assert.deepEqual(doorwayMarkersForPlace('yc-580',onlyIronWorks),[]);
});
