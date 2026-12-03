import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {PLAYER_AVATAR_SHAPE} from '../src/player-avatar.ts';
import {TBPN_DESK} from '../src/streetLifeData.ts';
import {createTBPNHosts,TBPN_HOSTS} from '../src/tbpnHosts.ts';

const streetLifeSource=readFileSync(new URL('../src/streetLife.ts',import.meta.url),'utf8');

test('TBPN host metadata is exactly the two officially credited hosts',()=>{
  assert.deepEqual(TBPN_HOSTS.map(host=>host.name),['Jordi Hays','John Coogan']);
  assert.deepEqual(TBPN_HOSTS.map(host=>host.id),['fictional-desk-host-0','fictional-desk-host-1']);
  assert.equal(TBPN_HOSTS.length,2);
});

test('host risers clear the countertop and expose the main-logo overlap for front-view review',()=>{
  assert.deepEqual(TBPN_HOSTS.map(host=>host.anchor),[
    {x:-1.4,y:.4,z:-.25},
    {x:1.4,y:.4,z:-.25},
  ]);
  const counterTop=1.78,wordmarkHeight=4.8*283/1396,mainLogoHalfWidth=4.8/2,mainLogoBottom=2.64-wordmarkHeight/2;
  for(const host of TBPN_HOSTS){
    const headBottom=host.anchor.y+PLAYER_AVATAR_SHAPE.head.position[1]-PLAYER_AVATAR_SHAPE.head.radius;
    const headTop=host.anchor.y+PLAYER_AVATAR_SHAPE.head.position[1]+PLAYER_AVATAR_SHAPE.head.radius;
    const headMinX=host.anchor.x-PLAYER_AVATAR_SHAPE.head.radius,headMaxX=host.anchor.x+PLAYER_AVATAR_SHAPE.head.radius;
    const footBottom=host.anchor.y+PLAYER_AVATAR_SHAPE.legs[0].position[1]-PLAYER_AVATAR_SHAPE.legs[0].size[1]/2;
    const supportTop=host.anchor.y,supportBottom=supportTop-host.support.height;
    assert.ok(Math.abs(supportTop-footBottom)<1e-9);
    assert.ok(Math.abs(supportBottom-.25)<1e-9);
    assert.ok(Math.abs(host.anchor.x)+host.support.width/2<=9.2/2);
    assert.ok(Math.abs(host.anchor.z)+host.support.depth/2<=3.05/2);
    assert.ok(headBottom>counterTop);
    assert.ok(Math.abs(headBottom-1.8)<1e-9);
    assert.ok(Math.abs(headTop-2.26)<1e-9);
    assert.ok(headMinX<mainLogoHalfWidth&&headMaxX>-mainLogoHalfWidth);
    assert.ok(Math.abs((headTop-mainLogoBottom)-.106533)<1e-6);
    assert.ok(Math.abs(footBottom-.4)<1e-9);
  }
});

test('standing host risers replace the intersecting stool props',()=>{
  const hostProps=streetLifeSource.slice(
    streetLifeSource.indexOf('// Two microphones, headphones, monitor and desk cards.'),
    streetLifeSource.indexOf('// Camera tripods sit outside the join spot'),
  );
  assert.ok(hostProps.length>0);
  assert.doesNotMatch(hostProps,/stool\s*\(/);
  assert.doesNotMatch(streetLifeSource,/function stool\s*\(/);
});

test('desk nameplates fit beside host silhouettes and stay clear of the desk and main logos',()=>{
  const avatarHalfWidth=Math.max(...PLAYER_AVATAR_SHAPE.shirt.map(part=>Math.abs(part.position[0])+part.size[0]/2));
  const deskHalfWidth=5.3/2,deskLogoHalfWidth=2.3/2,mainLogoBottom=2.64-(4.8*283/1396)/2;
  assert.deepEqual(TBPN_HOSTS.map(host=>host.nameplate),[
    {x:-2.3,y:1.42,z:1.02,width:.65,height:.2},
    {x:2.3,y:1.42,z:1.02,width:.65,height:.2},
  ]);
  for(const host of TBPN_HOSTS){
    const {x,y,z,width,height}=host.nameplate;
    const plateMin=x-width/2,plateMax=x+width/2,avatarMin=host.anchor.x-avatarHalfWidth,avatarMax=host.anchor.x+avatarHalfWidth;
    assert.ok(plateMax<avatarMin||plateMin>avatarMax,`${host.name} nameplate overlaps its avatar`);
    assert.ok(plateMin>=-deskHalfWidth&&plateMax<=deskHalfWidth);
    assert.ok(plateMax< -deskLogoHalfWidth||plateMin>deskLogoHalfWidth);
    assert.ok(y+height/2<mainLogoBottom);
    assert.equal(z,1.02);
  }
});

test('host anchors preserve the TBPN desk transform, world positions, and lifecycle',()=>{
  assert.deepEqual(TBPN_DESK,{x:9,z:4.45,rotation:Math.PI,join:{x:9,z:1.2}});
  const parent=new THREE.Group(),updates:Array<[number,boolean]>=[],disposed:string[]=[],created:THREE.Group[]=[];
  const hosts=createTBPNHosts(parent,(host)=>{
    const root=new THREE.Group();created.push(root);
    return {root,update:(time,joined)=>updates.push([time,joined]),dispose:()=>disposed.push(host.id)};
  });
  hosts.root.updateMatrixWorld(true);
  assert.deepEqual(hosts.root.position.toArray(),[9,0,4.45]);
  assert.equal(hosts.root.rotation.y,Math.PI);
  assert.deepEqual(created.map(root=>root.name),['fictional-desk-host-0','fictional-desk-host-1']);
  assert.deepEqual(created.map(root=>root.userData.tbpnHost),[
    {id:'fictional-desk-host-0',name:'Jordi Hays'},
    {id:'fictional-desk-host-1',name:'John Coogan'},
  ]);
  const positions=created.map(root=>root.getWorldPosition(new THREE.Vector3()));
  const expected=[new THREE.Vector3(10.4,.4,4.7),new THREE.Vector3(7.6,.4,4.7)];
  positions.forEach((actual,index)=>assert.ok(actual.distanceTo(expected[index])<1e-9));
  for(const root of created){
    const forward=new THREE.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(Math.abs(forward.x)<1e-9);assert.ok(Math.abs(forward.z+1)<1e-9);
  }
  hosts.update(.25,true);assert.deepEqual(updates,[[.25,true],[.25,true]]);
  hosts.dispose();hosts.dispose();
  assert.deepEqual(disposed,['fictional-desk-host-0','fictional-desk-host-1']);
  assert.equal(parent.children.length,0);
  hosts.update(.5,false);assert.equal(updates.length,2);
});

test('host factory failure disposes prior instances and removes the partial host root',()=>{
  const parent=new THREE.Group(),firstRoot=new THREE.Group(),disposed:string[]=[],failure=new Error('second host failed');
  let factoryCalls=0;
  assert.throws(()=>createTBPNHosts(parent,(host,index)=>{
    factoryCalls++;
    if(index===1)throw failure;
    return {root:firstRoot,dispose:()=>disposed.push(host.id)};
  }),error=>error===failure);
  assert.equal(factoryCalls,2);
  assert.deepEqual(disposed,[TBPN_HOSTS[0].id]);
  assert.equal(firstRoot.parent,null);
  assert.equal(parent.children.length,0);
});
