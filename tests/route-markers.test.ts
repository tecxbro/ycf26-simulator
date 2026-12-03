import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,Group,Mesh,MeshBasicMaterial} from 'three';
import {RouteMarkerPool} from '../src/route-markers';

function makePool(){
  const group=new Group(),geometry=new BoxGeometry(),material=new MeshBasicMaterial();
  let created=0;
  const pool=new RouteMarkerPool(group,()=>{created++;return new Mesh(geometry,material);});
  return {group,pool,geometry,material,created:()=>created};
}

test('unchanged route inputs reuse marker objects without allocating',t=>{
  const {group,pool,geometry,material,created}=makePool();
  t.after(()=>{geometry.dispose();material.dispose();});
  assert.equal(pool.update({x:0,z:0},{x:8,z:0}),true);
  const markers=[...group.children];
  const positions=markers.map(marker=>marker.position.x);
  assert.deepEqual(positions,[1.6,3.2,4.8,6.4]);
  assert.equal(created(),4);

  assert.equal(pool.update({x:0,z:0},{x:8,z:0}),false);
  assert.equal(created(),4);
  assert.equal(group.children.length,markers.length);
  markers.forEach((marker,index)=>assert.strictEqual(group.children[index],marker));
  assert.deepEqual(group.children.map(marker=>marker.position.x),positions);
});

test('player movement and destination changes update the existing marker pool',t=>{
  const {group,pool,geometry,material,created}=makePool();
  t.after(()=>{geometry.dispose();material.dispose();});
  pool.update({x:0,z:0},{x:8,z:0});
  const markers=[...group.children];

  assert.equal(pool.update({x:2,z:0},{x:8,z:0}),true);
  assert.deepEqual(group.children.slice(0,2).map(marker=>marker.position.x),[4,6]);
  assert.deepEqual(group.children.map(marker=>marker.visible),[true,true,false,false]);
  assert.equal(created(),4);

  assert.equal(pool.update({x:2,z:0},{x:2,z:8}),true);
  assert.deepEqual(group.children.map(marker=>marker.position.x),[2,2,2,2]);
  assert.deepEqual(group.children.map(marker=>marker.position.z),[1.6,3.2,4.8,6.4]);
  assert.ok(group.children.every(marker=>marker.visible));
  assert.equal(created(),4);
  markers.forEach((marker,index)=>assert.strictEqual(group.children[index],marker));
});

test('a pool grown from a short route hides every marker on a zero-length route',t=>{
  const {group,pool,geometry,material,created}=makePool();
  t.after(()=>{geometry.dispose();material.dispose();});
  assert.equal(pool.update({x:0,z:0},{x:3.2,z:0}),true);
  assert.deepEqual(group.children.map(marker=>marker.visible),[true]);
  assert.equal(created(),1);

  assert.equal(pool.update({x:0,z:0},{x:8,z:0}),true);
  assert.deepEqual(group.children.map(marker=>marker.visible),[true,true,true,true]);
  assert.equal(created(),4);
  const markers=[...group.children];

  assert.equal(pool.update({x:0,z:0},{x:0,z:0}),true);
  assert.deepEqual(group.children.map(marker=>marker.visible),[false,false,false,false]);
  assert.equal(group.children.length,4);
  assert.equal(created(),4);
  markers.forEach((marker,index)=>assert.strictEqual(group.children[index],marker));
});

test('mutating the existing player position object updates route markers',t=>{
  const {group,pool,geometry,material,created}=makePool();
  t.after(()=>{geometry.dispose();material.dispose();});
  const start={x:0,z:0},end={x:8,z:0};
  assert.equal(pool.update(start,end),true);
  const markers=[...group.children];

  start.x=2;
  assert.equal(pool.update(start,end),true);
  assert.deepEqual(group.children.slice(0,2).map(marker=>marker.position.x),[4,6]);
  assert.deepEqual(group.children.map(marker=>marker.visible),[true,true,false,false]);
  assert.equal(created(),4);
  markers.forEach((marker,index)=>assert.strictEqual(group.children[index],marker));
});
