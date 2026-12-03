import test from 'node:test';
import assert from 'node:assert/strict';
import {STREET_SPAWN,STREET_DOOR,STREET_PHOTO_BOOTH,collides,movePosition} from '../src/data.ts';
import {STREET_ENTRANCES,STREET_SOLIDS} from '../src/dogpatch-street.ts';
import {FOOD_TRUCKS,PEDESTRIANS,STREET_LIFE_OBSTACLES,TBPN_DESK,advancePedestrianTime,canJoinStreetDesk,pedestrianBodyObstacleAt,pedestrianPose,streetLifeObstacleList} from '../src/streetLifeData.ts';
import {INITIAL_STREET_VIEW} from '../src/navigation.ts';
import {FOUNDER_BODY_FOOTPRINT,humanBodyObstacle} from '../src/human-collision.ts';

test('street props leave spawn, entrance and a full center-lane route clear',()=>{
  const props=STREET_LIFE_OBSTACLES;
  for(const p of [STREET_SPAWN,STREET_DOOR,TBPN_DESK.join])assert.ok(!collides(p.x,p.z,props));
  for(let x=-54;x<=54;x+=.2)assert.ok(!collides(x,0,props),`Center lane blocked at ${x}`);
  for(let z=-9;z<9.3;z+=.1)assert.ok(!collides(STREET_DOOR.x,z,props),'Hall approach must remain open');
  // The point directly in front of each service hatch is reachable.
  for(const truck of FOOD_TRUCKS)assert.ok(!collides(truck.x,truck.z+2.1,props));
});
test('the initial narrow street view frames the 560 doorway and door number clear of the taco truck',()=>{
  const radius=Math.cos(INITIAL_STREET_VIEW.elevation)*INITIAL_STREET_VIEW.zoom;
  const camera={x:STREET_SPAWN.x+Math.sin(INITIAL_STREET_VIEW.yaw)*radius,y:1.8+Math.sin(INITIAL_STREET_VIEW.elevation)*INITIAL_STREET_VIEW.zoom,z:STREET_SPAWN.z+Math.cos(INITIAL_STREET_VIEW.yaw)*radius};
  const forward={x:STREET_SPAWN.x-camera.x,z:STREET_SPAWN.z-camera.z};
  const door=STREET_ENTRANCES.yc560.door;
  const truck=FOOD_TRUCKS.find(item=>item.id==='little-tortilla')!;
  const footprint=STREET_LIFE_OBSTACLES.find(item=>item.x===truck.x&&item.z===truck.z)!;
  const halfHorizontalFov=Math.atan(Math.tan(INITIAL_STREET_VIEW.fov*Math.PI/360)*.42);
  const halfVerticalFov=INITIAL_STREET_VIEW.fov*Math.PI/360;
  const cameraPitch=Math.atan2(1.8-camera.y,radius);
  for(const labelY of [3.4-.19,3.4+.19]){
    const labelPitch=Math.atan2(labelY-camera.y,Math.hypot(door.x-camera.x,door.z-camera.z));
    assert.ok(Math.abs(labelPitch-cameraPitch)<halfVerticalFov,'the doorway-local 560 number fits vertically without camera drag');
  }
  const truckDepthFraction=(camera.z-truck.z)/(camera.z-door.z);
  for(const targetX of [door.x-1.45,door.x+1.45]){
    const sightline={x:targetX-camera.x,z:door.z-camera.z};
    const angle=Math.atan2(forward.x*sightline.z-forward.z*sightline.x,forward.x*sightline.x+forward.z*sightline.z);
    assert.ok(Math.abs(angle)<halfHorizontalFov,'the full 560 doorway fits the narrow starting frame');
    const xAtTruck=camera.x+(targetX-camera.x)*truckDepthFraction;
    assert.ok(xAtTruck<truck.x-footprint.w/2||xAtTruck>truck.x+footprint.w/2,'the taco truck does not cover the 560 doorway');
  }
});
test('truck and desk bodies stop movement rather than letting players clip inside',()=>{
  for(const body of STREET_LIFE_OBSTACLES.slice(0,3)){
    assert.ok(collides(body.x,body.z,STREET_LIFE_OBSTACLES));
    const start={x:body.x,z:body.z+body.d/2+.4};
    assert.equal(movePosition(start,0,-.15,STREET_LIFE_OBSTACLES,{x:54,minZ:-9.4,maxZ:9.3}).z,start.z);
  }
});
test('integrated props leave all corrected doorways and the separate photo kiosk reachable',()=>{
  const kiosk={...STREET_PHOTO_BOOTH,w:2.4,d:1.35};
  const obstacles=[...STREET_SOLIDS,...STREET_LIFE_OBSTACLES,kiosk];
  const bounds={x:54,minZ:-9.4,maxZ:9.3};
  for(const gate of Object.values(STREET_ENTRANCES))for(const p of [gate.approach,gate.return]){
    assert.ok(!collides(p.x,p.z,obstacles),`${gate.address} threshold or return is obstructed`);
  }
  for(const gate of Object.values(STREET_ENTRANCES))for(let t=0;t<=6;t+=.1){
    assert.ok(!collides(gate.approach.x+gate.outward.x*t,gate.approach.z+gate.outward.z*t,obstacles),`${gate.address} straight entry/escape corridor is blocked`);
  }
  const points=[...Object.values(STREET_ENTRANCES).map(g=>g.approach),TBPN_DESK.join,{x:STREET_PHOTO_BOOTH.x,z:STREET_PHOTO_BOOTH.z-2.5}];
  for(const target of points){
    let position={...STREET_SPAWN};
    const waypoints=target.z<0?[{x:position.x,z:target.z},target]:[{x:position.x,z:0},{x:target.x,z:0},target];
    for(const waypoint of waypoints){
      const steps=Math.ceil(Math.hypot(waypoint.x-position.x,waypoint.z-position.z)/.1);
      const dx=(waypoint.x-position.x)/Math.max(1,steps),dz=(waypoint.z-position.z)/Math.max(1,steps);
      for(let i=0;i<steps;i++)position=movePosition(position,dx,dz,obstacles,bounds);
      assert.ok(Math.hypot(position.x-waypoint.x,position.z-waypoint.z)<.01,`Walk blocked before ${JSON.stringify(target)}`);
    }
  }
  for(const prop of STREET_LIFE_OBSTACLES)assert.ok(Math.abs(prop.x-kiosk.x)>(prop.w+kiosk.w)/2||Math.abs(prop.z-kiosk.z)>(prop.d+kiosk.d)/2,'Desk/truck must not occupy the kiosk');
});
test('all fictional walking routes stay clear of new scenery for repeated laps',()=>{
  assert.equal(new Set(PEDESTRIANS.map(p=>p.id)).size,PEDESTRIANS.length);
  PEDESTRIANS.forEach((p,i)=>{for(let t=0;t<=240;t+=.5){const pose=pedestrianPose(p,t,i);assert.ok(!collides(pose.x,pose.z,STREET_LIFE_OBSTACLES,.24),p.id);assert.ok(Math.abs(pose.x)<54&&pose.z>-9.4&&pose.z<9.3);assert.ok(Number.isFinite(pose.yaw));}});
  assert.deepEqual(pedestrianPose(PEDESTRIANS[0],12,0),pedestrianPose(PEDESTRIANS[0],12,0));
});
test('people block movement by torso footprint, not their A-pose width',()=>{
  const person=PEDESTRIANS[0],pose=pedestrianPose(person,20,0),body=pedestrianBodyObstacleAt(person,20,0);
  assert.ok(Math.abs(body.w-.3*person.height)<1e-12);
  assert.ok(Math.abs(body.d-.5*person.height)<1e-12);
  assert.ok(collides(pose.x,pose.z,[body]));
  const start={x:body.x,z:body.z+.65};
  assert.deepEqual(movePosition(start,0,-.2,[body],{x:54,minZ:-20,maxZ:20}),start);
  assert.notEqual(pedestrianBodyObstacleAt(person,21,0).x,body.x);
  const unrotated=humanBodyObstacle({x:0,z:0});
  assert.ok(!collides(unrotated.x+.8,unrotated.z,[unrotated]));
  assert.deepEqual(FOUNDER_BODY_FOOTPRINT,{centerX:0,centerZ:0,width:.65,depth:.36});
  const rotated=humanBodyObstacle({x:0,z:0},Math.PI/2);
  assert.ok(Math.abs(rotated.w-FOUNDER_BODY_FOOTPRINT.depth)<1e-12);
  assert.ok(Math.abs(rotated.d-FOUNDER_BODY_FOOTPRINT.width)<1e-12);
});
test('moving pedestrians pause before overlapping a stationary player',()=>{
  const person=PEDESTRIANS[0],player=pedestrianPose(person,10,0);
  let routeTime=0;
  for(let i=0;i<120;i++){
    const next=advancePedestrianTime(person,routeTime,.1,0,player);
    const body=pedestrianBodyObstacleAt(person,next,0);
    assert.ok(!collides(player.x,player.z,[body]));
    if(next===routeTime)break;
    routeTime=next;
  }
  assert.ok(routeTime<10);
  assert.equal(advancePedestrianTime(person,routeTime,.1,0,{x:player.x+8,z:player.z}),routeTime+.1);
});
test('large movement cannot tunnel through a street prop or pedestrian',()=>{
  const bounds={x:54,minZ:-20,maxZ:20},prop=STREET_LIFE_OBSTACLES[0];
  const pastProp=movePosition({x:prop.x-5,z:prop.z},10,0,[prop],bounds);
  assert.ok(pastProp.x<prop.x);
  assert.ok(!collides(pastProp.x,pastProp.z,[prop]));
  const body=pedestrianBodyObstacleAt(PEDESTRIANS[0],0,0);
  const pastPerson=movePosition({x:body.x-5,z:body.z},10,0,[body],bounds);
  assert.ok(pastPerson.x<body.x);
  assert.ok(!collides(pastPerson.x,pastPerson.z,[body]));
});
test('mutated pedestrian colliders stay registered for player movement',()=>{
  const person=PEDESTRIANS[0],body=pedestrianBodyObstacleAt(person,20,0);
  const movementObstacles=[...streetLifeObstacleList([body])];
  assert.equal(movementObstacles.at(-1),body);
  Object.assign(body,pedestrianBodyObstacleAt(person,21,0));
  const position=movePosition({x:body.x-1,z:body.z},2,0,movementObstacles,{x:54,minZ:-20,maxZ:20});
  assert.ok(position.x<body.x);
  assert.ok(!collides(position.x,position.z,movementObstacles));
});
test('desk invitation is proximity-gated and cannot activate from spawn or hall entrance',()=>{
  assert.ok(canJoinStreetDesk(TBPN_DESK.join));
  assert.ok(canJoinStreetDesk({x:TBPN_DESK.join.x+2.9,z:TBPN_DESK.join.z}));
  assert.ok(!canJoinStreetDesk({x:TBPN_DESK.join.x+3.1,z:TBPN_DESK.join.z}));
  assert.ok(!canJoinStreetDesk(STREET_SPAWN));assert.ok(!canJoinStreetDesk(STREET_DOOR));
});
