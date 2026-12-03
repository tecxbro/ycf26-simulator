import test from 'node:test';
import assert from 'node:assert/strict';
import {RUNTIME_VENUES} from '../src/runtime-venues';
import {streetEntranceForVenue,venueCrossing} from '../src/venue-navigation';
import {prioritizeYc580Door,yc580DoorArmedAfterTransition,yc580DoorPrompt} from '../src/yc580-entry';

const yc580=RUNTIME_VENUES.find(venue=>venue.id==='yc-580')!;

test('white 580 doorway cue is temporary and explains walking through both ways',()=>{
  assert.equal(yc580DoorPrompt('street','door','yc-580'),'Walk through to enter white 580');
  assert.equal(yc580DoorPrompt('yc-580','door','yc-580'),'Walk through to return to 20th Street');
  assert.equal(yc580DoorPrompt('street',null,'yc-580'),undefined);
  assert.equal(yc580DoorPrompt('yc-580','company:sample','yc-580'),undefined);
  assert.equal(yc580DoorPrompt('street','door','yc-560'),undefined);
  assert.equal(yc580DoorPrompt('yc-560','door','yc-580'),undefined);
});

test('white 580 exit takes priority over nearby interactions only inside its doorway range',()=>{
  const exitDistance=Math.hypot(0-yc580.exit.x,11.95-yc580.exit.z);
  assert.equal(prioritizeYc580Door('yc-580','founder:nearby',exitDistance),'door');
  assert.equal(prioritizeYc580Door('yc-580','company:nearby',exitDistance),'door');
  assert.equal(prioritizeYc580Door('yc-580','founder:nearby',3),'founder:nearby');
  assert.equal(prioritizeYc580Door('yc-580','company:nearby',3),'company:nearby');
  assert.equal(prioritizeYc580Door('yc-560','founder:nearby',exitDistance),'founder:nearby');
});

test('white 580 entry and return rearm immediately without changing other venue latches',()=>{
  assert.equal(yc580DoorArmedAfterTransition('street','yc-580'),true);
  assert.equal(yc580DoorArmedAfterTransition('yc-580','street'),true);
  assert.equal(yc580DoorArmedAfterTransition('street','yc-560'),false);
  assert.equal(yc580DoorArmedAfterTransition('yc-560','street'),false);
});

test('white 580 traversal does not bounce on spawn and permits an immediate deliberate turn-back',()=>{
  const entrance=streetEntranceForVenue('yc-580');
  const entered=venueCrossing('street',{x:entrance.approach.x,z:entrance.approach.z+.2},{x:entrance.approach.x,z:entrance.approach.z-.2},true,true,RUNTIME_VENUES)!;
  assert.equal(entered.venueId,'yc-580');
  assert.equal(venueCrossing('yc-580',entered.spawn,{x:entered.spawn.x,z:entered.spawn.z-.1},yc580DoorArmedAfterTransition('street','yc-580'),true,RUNTIME_VENUES),undefined,'continuing inward from spawn cannot immediately return');

  const returned=venueCrossing('yc-580',{x:yc580.exit.x,z:yc580.exit.z-.2},{x:yc580.exit.x,z:yc580.exit.z+.2},true,true,RUNTIME_VENUES)!;
  assert.equal(returned.venueId,'street');
  assert.equal(venueCrossing('street',returned.spawn,{x:returned.spawn.x,z:returned.spawn.z+.1},yc580DoorArmedAfterTransition('yc-580','street'),true,RUNTIME_VENUES),undefined,'continuing out from spawn cannot immediately reenter');
  assert.equal(venueCrossing('street',returned.spawn,{x:entrance.approach.x,z:entrance.approach.z-.2},yc580DoorArmedAfterTransition('yc-580','street'),true,RUNTIME_VENUES)?.venueId,'yc-580','a deliberate turn-back works immediately');
});

test('white 580 accepts sideways entry and return when the path crosses within each opening',()=>{
  const entrance=streetEntranceForVenue('yc-580');
  const entered=venueCrossing('street',
    {x:entrance.approach.x-2,z:entrance.approach.z+.4},
    {x:entrance.approach.x+2,z:entrance.approach.z-.4},
    true,true,RUNTIME_VENUES);
  assert.equal(entered?.venueId,'yc-580','doorway intersection is inside even if the endpoint is sideways');

  const returned=venueCrossing('yc-580',
    {x:yc580.exit.x-3.5,z:yc580.exit.z-.2},
    {x:yc580.exit.x+3.5,z:yc580.exit.z+.2},
    true,true,RUNTIME_VENUES);
  assert.equal(returned?.venueId,'street','exit intersection is inside even if the endpoint is sideways');
});
