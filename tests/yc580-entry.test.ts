import test from 'node:test';
import assert from 'node:assert/strict';
import {createDogpatchStreet} from '../src/dogpatch-street';
import {moveInVenue,RUNTIME_VENUES} from '../src/runtime-venues';
import {interactWithYc580Door,streetEntranceForVenue,venueCrossing} from '../src/venue-navigation';
import {prioritizeYc580Door,yc580DoorArmedAfterTransition,yc580DoorPrompt} from '../src/yc580-entry';

const yc580=RUNTIME_VENUES.find(venue=>venue.id==='yc-580')!;

test('white 580 doorway action appears only near the entry or exit',()=>{
  assert.equal(yc580DoorPrompt('street','door','yc-580'),'Enter White 580');
  assert.equal(yc580DoorPrompt('yc-580','door','yc-580'),'Return to 20th Street');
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

test('white 580 entry works when walking along the facade from either side',()=>{
  const entrance=streetEntranceForVenue('yc-580');
  const street=createDogpatchStreet({textured:false,labels:false});
  try{
    for(const side of [-1,1]){
      let position={x:entrance.approach.x+side*4,z:entrance.approach.z-.35};
      let entered;
      for(let frame=0;frame<24&&!entered;frame++){
        const next=moveInVenue('street',position,-side*.22,0,street.obstacles);
        entered=venueCrossing('street',position,next,true,true,RUNTIME_VENUES);
        position=next;
      }
      assert.equal(entered?.venueId,'yc-580');
    }
    const before={x:entrance.approach.x+1.4,z:entrance.approach.z+.35};
    const next=moveInVenue('street',before,-.22,0,street.obstacles);
    assert.equal(venueCrossing('street',before,next,true,true,RUNTIME_VENUES),undefined);
  }finally{
    street.dispose();
  }
});

test('the nearby White 580 action enters or exits through the same portal',()=>{
  const entrance=streetEntranceForVenue('yc-580');
  assert.deepEqual(interactWithYc580Door('street',entrance.approach,RUNTIME_VENUES),
    {venueId:'yc-580',spawn:yc580.spawn,portalId:'yc-580-entry'});
  assert.deepEqual(interactWithYc580Door('yc-580',yc580.exit,RUNTIME_VENUES),
    {venueId:'street',spawn:entrance.return,portalId:'yc-580-exit'});
  assert.equal(interactWithYc580Door('street',{x:entrance.approach.x+3,z:entrance.approach.z},RUNTIME_VENUES),undefined);
  assert.equal(interactWithYc580Door('yc-560',yc580.exit,RUNTIME_VENUES),undefined);
});
