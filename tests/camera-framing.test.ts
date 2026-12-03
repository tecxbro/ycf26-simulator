import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {companyPosterFocus,companyPosterFocusForCollapsedOrbit,fitOrbitToBounds} from '../src/camera-framing';
import {companyBooths} from '../src/exhibition-data';
import {HALL_CAMERA_BOUNDS as IRON_WORKS_CAMERA_BOUNDS} from '../src/hall-layout';
import {HALL_CAMERA_BOUNDS} from '../src/venues/yc560-layout';

test('580 entry-wall camera stays outside the avatar head while respecting the room bounds',()=>{
  const player={x:-3.1,z:16},camera=new Vector3(-3.1,3,28);
  const original={...player};fitOrbitToBounds(camera,player,HALL_CAMERA_BOUNDS,0);
  assert.ok(Math.hypot(camera.x-player.x,camera.z-player.z)>=3.999999);
  assert.ok(camera.z<=16.3&&Math.abs(camera.x)<=23.3);
  assert.deepEqual(player,original);
});
test('corner recovery keeps a usable boom for every requested orbit direction',()=>{
  for(const x of [-23,23])for(const z of [-52,16])for(let yaw=-Math.PI;yaw<Math.PI;yaw+=Math.PI/8){
    const camera=new Vector3(x+Math.sin(yaw)*12,4,z+Math.cos(yaw)*12);
    fitOrbitToBounds(camera,{x,z},HALL_CAMERA_BOUNDS,yaw);
    assert.ok(Math.hypot(camera.x-x,camera.z-z)>=3.999999);
    assert.ok(camera.x>=-23.3&&camera.x<=23.3&&camera.z>=-52.3&&camera.z<=16.3);
  }
});
test('an already legal view keeps its authored camera position and angle',()=>{
  const camera=new Vector3(3,5,-14),before=camera.clone();
  fitOrbitToBounds(camera,{x:3,z:-26},HALL_CAMERA_BOUNDS,0);
  assert.deepEqual(camera,before);
});

test('street sidewalk recovery keeps the camera outside the avatar near the photo booth',()=>{
  const streetCamera={x:55,minZ:-10,maxZ:9};
  const player={x:-19,z:8.8};
  const camera=new Vector3(player.x,1.9,9);
  fitOrbitToBounds(camera,player,streetCamera,0);
  assert.ok(Math.hypot(camera.x-player.x,camera.z-player.z)>=3.999999);
  assert.ok(camera.z<=9&&camera.z>=-10&&Math.abs(camera.x)<=55);
});

test('asymmetric brown560 bounds preserve the western hall without exposing an invented eastern wing',()=>{
  const bounds={x:46,minX:-46,maxX:11.05,minZ:-16,maxZ:18.2};
  for(const x of [-43.6,8.8])for(let yaw=-Math.PI;yaw<Math.PI;yaw+=Math.PI/8){
    const camera=new Vector3(x+Math.sin(yaw)*12,6,Math.cos(yaw)*12);
    fitOrbitToBounds(camera,{x,z:0},bounds,yaw);
    assert.ok(camera.x>=-46&&camera.x<=11.05);
    assert.ok(Math.hypot(camera.x-x,camera.z)>=3.999999);
  }
});

test('collapsed company views recover a safe focus using synthetic booth geometry',()=>{
  const booth={x:0,z:13,floorY:0,standOffsetZ:0,standDepth:1.4};
  const boundaryApproach={x:0,z:IRON_WORKS_CAMERA_BOUNDS.maxZ};
  const focus=companyPosterFocusForCollapsedOrbit(booth,boundaryApproach,IRON_WORKS_CAMERA_BOUNDS,0,.14,12);
  assert.deepEqual(focus,companyPosterFocus(booth));
  const interiorApproach={x:0,z:0};
  assert.equal(companyPosterFocusForCollapsedOrbit(booth,interiorApproach,IRON_WORKS_CAMERA_BOUNDS,0,.14,12),null);
});
