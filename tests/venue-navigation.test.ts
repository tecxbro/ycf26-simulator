import test from 'node:test';
import assert from 'node:assert/strict';
import {IRON_WORKS_VENUE,streetEntranceForVenue,venueCrossing,type InteriorVenue,type InteriorVenueId} from '../src/venue-navigation';
import {doorArmedAfterTransition} from '../src/navigation';
import {moveInVenue,RUNTIME_VENUES} from '../src/runtime-venues';
import {createYC580Interior} from '../src/venues/yc580/scene';

const ids:InteriorVenueId[]=['yc-580','yc-560','iron-works'];
const available:InteriorVenue[]=ids.map((id,i)=>({...IRON_WORKS_VENUE,id,spawn:{x:i,z:11}}));
test('each available street portal selects its own venue and safe return, never the old hall alias',()=>{
  for(const venue of available){
    const gate=streetEntranceForVenue(venue.id);
    const from={x:gate.approach.x+gate.outward.x*.2,z:gate.approach.z+gate.outward.z*.2};
    const to={x:gate.approach.x-gate.outward.x*.2,z:gate.approach.z-gate.outward.z*.2};
    assert.deepEqual(venueCrossing('street',from,to,true,true,available),{venueId:venue.id,spawn:venue.spawn,portalId:`${venue.id}-entry`});
    assert.deepEqual(venueCrossing(venue.id,{x:0,z:12.9},{x:0,z:13.1},true,true,available),{venueId:'street',spawn:gate.return,portalId:`${venue.id}-exit`});
    assert.equal(venueCrossing('street',to,from,true,true,available),undefined,'walking away cannot enter');
    assert.equal(venueCrossing('street',from,to,false,true,available),undefined,'transition latch prevents bounce');
    assert.equal(venueCrossing('street',from,to,true,false,available),undefined,'paused worlds cannot cross');
  }
});
test('brown 560 entry and exit use the doorway-plane intersection for angled movement',()=>{
  const brown560=RUNTIME_VENUES.find(v=>v.id==='yc-560')!;
  const entrance=streetEntranceForVenue('yc-560');
  const entryArmed=doorArmedAfterTransition('yc-560-entry');
  const exitArmed=doorArmedAfterTransition('yc-560-exit');
  const entryBefore={x:entrance.approach.x+1.2,z:entrance.approach.z+.03};
  const entryAfter={x:entrance.approach.x+1.28,z:entrance.approach.z-.03};
  assert.deepEqual(venueCrossing('street',entryBefore,entryAfter,entryArmed,true,RUNTIME_VENUES),{venueId:'yc-560',spawn:brown560.spawn,portalId:'yc-560-entry'});
  assert.equal(venueCrossing('street',{x:entrance.approach.x+1.32,z:entrance.approach.z+.03},{x:entrance.approach.x+1.24,z:entrance.approach.z-.03},entryArmed,true,RUNTIME_VENUES),undefined,'an endpoint inside the jamb cannot rescue an intersection outside it');

  const exitGate=brown560.exitGate!;
  const exitBefore={x:exitGate.approach.x-1.2,z:exitGate.approach.z-.03};
  const exitAfter={x:exitGate.approach.x-1.28,z:exitGate.approach.z+.03};
  assert.deepEqual(venueCrossing('yc-560',exitBefore,exitAfter,exitArmed,true,RUNTIME_VENUES),{venueId:'street',spawn:entrance.return,portalId:'yc-560-exit'});
  assert.equal(venueCrossing('yc-560',{x:exitGate.approach.x-1.32,z:exitGate.approach.z-.03},{x:exitGate.approach.x-1.24,z:exitGate.approach.z+.03},exitArmed,true,RUNTIME_VENUES),undefined,'an exit endpoint inside the jamb cannot rescue an intersection outside it');
});
test('brown 560 safe transition spawns allow intentional reversals without same-direction bounce',()=>{
  const brown560=RUNTIME_VENUES.find(v=>v.id==='yc-560')!;
  const entrance=streetEntranceForVenue('yc-560');
  assert.equal(doorArmedAfterTransition('yc-560-entry'),true);
  assert.equal(doorArmedAfterTransition('yc-560-exit'),true);
  assert.equal(doorArmedAfterTransition('yc-580-entry'),false);
  assert.equal(venueCrossing('yc-560',brown560.spawn,{x:brown560.spawn.x,z:brown560.spawn.z-.25},true,true,RUNTIME_VENUES),undefined,'entry momentum continues away from the exit plane');
  assert.equal(venueCrossing('street',entrance.return,{x:entrance.return.x,z:entrance.return.z+.25},true,true,RUNTIME_VENUES),undefined,'exit momentum continues away from the entry plane');
});
test('every shipped venue transitions through its own entry and return gate',()=>{
  for(const venue of RUNTIME_VENUES){
    const entrance=streetEntranceForVenue(venue.id),outside={x:entrance.approach.x+entrance.outward.x*.25,z:entrance.approach.z+entrance.outward.z*.25},inside={x:entrance.approach.x-entrance.outward.x*.25,z:entrance.approach.z-entrance.outward.z*.25};
    assert.equal(venueCrossing('street',outside,inside,true,true,RUNTIME_VENUES)?.venueId,venue.id);
    const gate=venue.exitGate??{approach:venue.exit,outward:{x:0,z:-1},halfWidth:2.5};
    const before={x:gate.approach.x+gate.outward.x*.25,z:gate.approach.z+gate.outward.z*.25},after={x:gate.approach.x-gate.outward.x*.25,z:gate.approach.z-gate.outward.z*.25};
    assert.equal(venueCrossing(venue.id,before,after,true,true,RUNTIME_VENUES)?.portalId,`${venue.id}-exit`);
  }
});
test('560 return crossing is reachable through the actual interior collision layout',()=>{
  const venue=RUNTIME_VENUES.find(v=>v.id==='yc-560')!,interior=createYC580Interior();
  try{let before={...venue.spawn};let transition;for(let step=0;step<32&&!transition;step++){const after=moveInVenue('yc-560',before,0,.225,interior.obstacles);transition=venueCrossing('yc-560',before,after,true,true,RUNTIME_VENUES);before=after;}assert.equal(transition?.portalId,'yc-560-exit');}finally{interior.dispose();}
});
test('a missing scene module leaves its doorway inactive rather than sending the player to another room',()=>{
  for(const id of ['yc-580','yc-560'] as const){
    const g=streetEntranceForVenue(id);
    assert.equal(venueCrossing('street',{x:g.approach.x,z:-8.7},{x:g.approach.x,z:-8.9},true,true,[IRON_WORKS_VENUE]),undefined);
  }
});
