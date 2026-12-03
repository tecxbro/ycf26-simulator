import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTBPNCamera} from '../src/tbpn-camera';

const player={x:8.385155614,z:2.283181034};
const focus={...player,y:1.8};
const original={x:8.396248488,y:2.498833917,z:-4.681839289};
const length=(a:typeof focus,b:typeof focus)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

test('matched low TBPN orbit clears the truck and its stationary lunch queue',()=>{
  const camera={...original},beforeFocus={...focus},beforePlayer={...player};
  assert.equal(resolveTBPNCamera(camera,focus,player),true);
  assert.ok(camera.z>=-.85-1e-10,'camera must be in front of the queue as well as the awning');
  assert.ok(length(camera,focus)>3,'original reproduced pose retains a comfortable boom');
  const factor=(camera.z-focus.z)/(original.z-focus.z);
  assert.ok(Math.abs(camera.x-(focus.x+(original.x-focus.x)*factor))<1e-10);
  assert.ok(Math.abs(camera.y-(focus.y+(original.y-focus.y)*factor))<1e-10);
  assert.deepEqual(focus,beforeFocus);assert.deepEqual(player,beforePlayer);
});

test('parallel rays clip at the cart side but do not create phantom obstructions beside it',()=>{
  for(const [x,blocked] of [[11.5,true],[11.9,false]] as const){
    const sidePlayer={x,z:1.2},camera={x,y:2.2,z:-4.68},before={...camera};
    assert.equal(resolveTBPNCamera(camera,{...sidePlayer,y:1.8},sidePlayer),blocked);
    if(blocked)assert.ok(camera.z>=-2.05-1e-10);
    else assert.deepEqual(camera,before);
  }
});

test('post-smoothing resolution is stable across repeated inward easing',()=>{
  const camera={...original};resolveTBPNCamera(camera,focus,player);
  const settled={...camera};
  for(let frame=0;frame<120;frame++){
    for(const axis of ['x','y','z'] as const)camera[axis]+=(original[axis]-camera[axis])*.1;
    resolveTBPNCamera(camera,focus,player);
    assert.ok(length(camera,settled)<1e-9,'no obstruction flicker or cumulative boom drift');
  }
  assert.equal(resolveTBPNCamera(camera,focus,player),false,'already-resolved point is unchanged');
});

test('clear high and short orbits near the desk are unchanged',()=>{
  for(const initial of [{...original,y:12},{x:player.x,y:2.5,z:0}]){
    const camera={...initial};
    assert.equal(resolveTBPNCamera(camera,focus,player),false);assert.deepEqual(camera,initial);
  }
});

test('the normal street spawn and all out-of-range poses are untouched',()=>{
  for(const outside of [{x:14,z:-7},{x:-12,z:8.4},{x:9,z:5}]){
    const camera={...original};
    assert.equal(resolveTBPNCamera(camera,{...outside,y:1.8},outside),false);
    assert.deepEqual(camera,original);
  }
});

test('1–3 metre retraction candidates never undercut the core avatar clearance',()=>{
  for(const z of [-1.6,0,1.2,1.8]){
    const closePlayer={x:8.2,z},closeFocus={...closePlayer,y:1.8};
    const camera={x:8.2,y:2.5,z:-4.68},before={...camera};
    assert.ok(length(camera,closeFocus)>3,'core supplies an already safe boom');
    assert.equal(resolveTBPNCamera(camera,closeFocus,closePlayer),false);
    assert.deepEqual(camera,before,`at z=${z} unsafe retraction must stay with core camera`);
  }
});

test('unjoined east-side waypoint frames the TBPN back panel and producer behind camera',()=>{
  // Fresh spawn -> 113 px right drag -> Shift+S 8.1 s -> A blocked.
  const eastPlayer={x:14.02,z:2.02},eastFocus={...eastPlayer,y:1.8};
  // 08b recomputes camera height from the *clamped* horizontal radius.
  const camera={x:14.043,y:eastFocus.y+Math.hypot(.023,9-eastPlayer.z)*Math.tan(.3),z:9},before={...camera};
  assert.ok(Math.hypot(eastPlayer.x-9,eastPlayer.z-1.2)>3,'unjoined; outside earlier helper scope');
  assert.equal(resolveTBPNCamera(camera,eastFocus,eastPlayer),true);
  assert.ok(camera.z<=5.45+1e-10,'TBPN back panel at z≈5.83 is behind camera');
  assert.ok((15.8-camera.x)/(camera.z-5)>1,'producer at (15.8,5) is outside horizontal view');
  assert.ok(Math.hypot(camera.x-eastFocus.x,camera.z-eastFocus.z)>=3.4-1e-10);
  assert.ok(length(camera,eastFocus)>=3);
  assert.deepEqual(eastFocus,{...eastPlayer,y:1.8});
  assert.equal(resolveTBPNCamera(camera,eastFocus,eastPlayer),false,'stable after smoothing');
  assert.notDeepEqual(camera,before);
});

test('east-side framing leaves close, away-facing, and unrelated street views with core camera',()=>{
  for(const player of [{x:12.5,z:2.02},{x:15.8,z:2.02}]){
    const camera={x:player.x+.023,y:5.35,z:9},before={...camera};
    assert.equal(resolveTBPNCamera(camera,{...player,y:1.8},player),false);
    assert.deepEqual(camera,before);
  }
  const eastPlayer={x:14.02,z:2.02},camera={x:14.02,y:5,z:-6},before={...camera};
  assert.equal(resolveTBPNCamera(camera,{...eastPlayer,y:1.8},eastPlayer),false);
  assert.deepEqual(camera,before);
});

test('approach-corridor edges ease the framing change without breaking the 3.4 m street bound',()=>{
  const player={x:14.7,z:2.02},focus={...player,y:1.8};
  const camera={x:14.723,y:3.96,z:9};
  assert.equal(resolveTBPNCamera(camera,focus,player),true);
  assert.ok(camera.z>5.45&&camera.z<9,'not a hard camera snap at corridor edge');
  assert.ok(Math.hypot(camera.x-focus.x,camera.z-focus.z)>=3.4);
  const close={x:14.02,z:2.8},nearFocus={...close,y:1.8},nearCamera={x:14.043,y:3.96,z:9};
  assert.equal(resolveTBPNCamera(nearCamera,nearFocus,close),true);
  assert.ok(nearCamera.z>=close.z+3.4-1e-10,'too close to the set for full panel clearance');
});
