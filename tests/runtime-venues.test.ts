import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RUNTIME_VENUES,venueFloorY,moveInVenue} from '../src/runtime-venues';
import {streetEntranceForVenue,venueCrossing} from '../src/venue-navigation';
import {createYC580Interior,YC580_VENUE} from '../src/venues/yc580';
import {createIronWorksCafe} from '../src/ironWorksCafe';
import {collides,companies} from '../src/data';
import {HALL_SCENERY_OBSTACLES} from '../src/hall-layout';
import * as THREE from 'three';
import {ExhibitionRenderer} from '../src/exhibition-module/renderer';
import {exhibitionLayouts,exhibitionArtwork} from '../src/exhibition-data';
import {YC580_UPSTAIRS_LAYOUT} from '../src/venues/yc580';

const positionedCompanies=companies.filter(c=>typeof c.x==='number'&&typeof c.z==='number') as Array<(typeof companies)[number] & {x:number;z:number}>;

test('each active street door enters its own runtime scene and returns only to its own safe street anchor',()=>{
  assert.deepEqual(RUNTIME_VENUES.map(v=>v.id),['yc-580','yc-560','iron-works']);
  for(const venue of RUNTIME_VENUES){
    const gate=streetEntranceForVenue(venue.id);
    const before={x:gate.approach.x+gate.outward.x*.2,z:gate.approach.z+gate.outward.z*.2};
    const after={x:gate.approach.x-gate.outward.x*.2,z:gate.approach.z-gate.outward.z*.2};
    assert.deepEqual(venueCrossing('street',before,after,true,true,RUNTIME_VENUES),{venueId:venue.id,spawn:venue.spawn,portalId:`${venue.id}-entry`});
    assert.equal(venueCrossing('street',before,after,false,true,RUNTIME_VENUES),undefined,'latched door cannot bounce');
    const exitBefore={x:venue.exit.x,z:venue.exit.z-.2},exitAfter={x:venue.exit.x,z:venue.exit.z+.2};
    assert.deepEqual(venueCrossing(venue.id,exitBefore,exitAfter,true,true,RUNTIME_VENUES),{venueId:'street',spawn:gate.return,portalId:`${venue.id}-exit`});
  }
});

test('integrated brown560 walks the stairs, upstairs40 company hall and return without a floor teleport',()=>{
  const room=createYC580Interior();
  const exhibition=new ExhibitionRenderer({scene:new THREE.Scene(),layouts:exhibitionLayouts,artwork:exhibitionArtwork});
  try{
    let position={...YC580_VENUE.spawn};
    const walk=(goal:{x:number;z:number})=>{
      for(let i=0;i<1000&&Math.hypot(position.x-goal.x,position.z-goal.z)>.015;i++){
        const d=Math.hypot(goal.x-position.x,goal.z-position.z),step=Math.min(.12,d);
        const obstacles=[...room.obstacles,...exhibition.getRuntimeColliders('yc-560',venueFloorY('yc-560',position)??0)];
        const previous=position;position=moveInVenue('yc-560',position,(goal.x-position.x)/d*step,(goal.z-position.z)/d*step,obstacles);
        assert.notDeepEqual(position,previous,`blocked moving toward ${JSON.stringify(goal)} from ${JSON.stringify(position)}`);
      }
      assert.ok(Math.hypot(position.x-goal.x,position.z-goal.z)<.015);
    };
    walk({x:0,z:-2});assert.equal(venueFloorY('yc-560',position),3.2);
    const stopped=moveInVenue('yc-560',position,12,0,room.obstacles);
    assert.equal(venueFloorY('yc-560',stopped),3.2);
    assert.ok(stopped.x<2.7,'large steps cannot tunnel through the lounge wall');
    for(const point of YC580_UPSTAIRS_LAYOUT.safeConnectors.stairToCompanyHall)walk(point);
    for(const point of YC580_UPSTAIRS_LAYOUT.safeConnectors.companyHallToCentralAisle)walk(point);
    walk({x:-31.5,z:-9.2});walk({x:-42.7,z:-9.2});
    assert.equal(venueFloorY('yc-560',position),3.2);
    assert.ok(exhibitionLayouts.get('yc-560')!.booths.every(booth=>booth.floorY===3.2));
    walk({x:-31.5,z:-9.2});walk({x:-31.5,z:11.5});walk({x:-16,z:11.5});walk({x:-16,z:1.2});
    for(const point of [...YC580_UPSTAIRS_LAYOUT.safeConnectors.stairToCompanyHall].reverse())walk(point);
    walk(YC580_VENUE.spawn);assert.equal(venueFloorY('yc-560',position),0);
    walk(YC580_VENUE.exit);
  }finally{exhibition.dispose();room.dispose();}
});

test('expanded real hall plus real cafe and sample booths keeps customer approach clear and counter solid',()=>{
  const cafe=createIronWorksCafe();
  try{
    const obstacles=[...HALL_SCENERY_OBSTACLES,...cafe.obstacles,...positionedCompanies.flatMap(c=>[{x:c.x,z:c.z,w:6,d:1.7},{x:c.x,z:c.z-1.05,w:6,d:.2}])];
    assert.equal(collides(18.48,6,obstacles),true);
    for(const p of [{x:10,z:6},{x:11.3,z:6},{x:17.02,z:6},{x:15.58,z:2.7},{x:15.58,z:9.3}])assert.equal(collides(p.x,p.z,obstacles),false,JSON.stringify(p));
  }finally{cafe.dispose();}
});
