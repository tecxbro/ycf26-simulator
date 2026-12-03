import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CameraBoom} from '../src/camera-boom';
import {createYC580Interior} from '../src/venues/yc580';
import type {ExhibitionCameraOccluder} from '../src/camera-occlusion';

function panel(companyId:string,min:T.Vector3,max:T.Vector3){
  const calls:boolean[]=[];
  const value:ExhibitionCameraOccluder={companyId,bounds:[new T.Box3(min,max)],setCutaway:hidden=>calls.push(hidden)};
  return {value,calls};
}

test('only the blocking company panel assembly cuts away and restores without hidden-bound flicker',()=>{
  const boom=new CameraBoom(),focus=new T.Vector3(0,1.8,0),camera=new T.Vector3(0,5,12);
  const blocker=panel('foreground',new T.Vector3(-.7,0,1.8),new T.Vector3(.7,3,2.2));
  const unrelated=panel('neighbor',new T.Vector3(5,0,2),new T.Vector3(6,3,2.2));
  boom.resolve(camera,focus,[blocker.value,unrelated.value]);
  boom.resolve(camera,focus,[blocker.value,unrelated.value]);
  assert.deepEqual(blocker.calls,[true]);assert.deepEqual(unrelated.calls,[]);
  boom.resolve(new T.Vector3(-8,5,12),focus,[blocker.value,unrelated.value]);
  assert.deepEqual(blocker.calls,[true,false]);
  boom.clear();assert.deepEqual(blocker.calls,[true,false]);
});

test('an active poster gets sightlines without treating its own surface as an obstruction',()=>{
  const boom=new CameraBoom(),focus=new T.Vector3(0,1.8,0),camera=new T.Vector3(0,5,12);
  const foreground=panel('other',new T.Vector3(2.7,0,5.8),new T.Vector3(3.3,4,6.2));
  const selected=panel('selected',new T.Vector3(5.4,0,-.1),new T.Vector3(6.6,2,.1));
  const panels=[foreground.value,selected.value];
  boom.resolve(camera,focus,panels);assert.deepEqual(foreground.calls,[]);
  boom.resolve(camera,focus,panels,{companyId:'selected',position:new T.Vector3(6,1.3,0)});
  assert.deepEqual(foreground.calls,[true]);assert.deepEqual(selected.calls,[]);
  boom.clear();assert.deepEqual(foreground.calls,[true,false]);
});

test('a poster-focused camera does not cut away the selected panel when its focus starts inside it',()=>{
  const boom=new CameraBoom(),focus=new T.Vector3(0,2.35,0),camera=new T.Vector3(0,3.239217,6.31);
  const selected=panel('selected',new T.Vector3(-.6,1.975,-.02),new T.Vector3(.6,2.725,.02));
  const foreground=panel('foreground',new T.Vector3(-1,1.5,1),new T.Vector3(1,3.2,2));
  boom.resolve(camera,focus,[selected.value,foreground.value],{companyId:'selected',position:focus.clone()});
  assert.deepEqual(selected.calls,[]);
  assert.deepEqual(foreground.calls,[true]);
  boom.clear();assert.deepEqual(foreground.calls,[true,false]);
});

test('560 upstairs hall follow view stays inside its opaque west wall without moving the player/colliders',()=>{
  const venue=createYC580Interior(),boom=new CameraBoom();
  const colliders=structuredClone(venue.obstacles);
  const focus=new T.Vector3(-36,5,-6),originalFocus=focus.clone();
  const camera=new T.Vector3(-49,5.9,-6);
  boom.setRoot(venue.scene);boom.resolve(camera,focus);
  assert.ok(camera.x > -44,`camera must stay inside the company hall west wall: ${camera.x}`);
  assert.deepEqual(focus,originalFocus);assert.deepEqual(venue.obstacles,colliders);
  boom.clear();venue.dispose();
});

test('legal low rear-stage 180 degree orbit shortens before the confirmed backdrop instead of hiding the stage',()=>{
  const root=new T.Group(),geometry=new T.BoxGeometry(16,6.8,.2),material=new T.MeshStandardMaterial({color:'#435c43'});
  const backdrop=new T.Mesh(geometry,material);backdrop.position.set(0,4.2,-80.2);backdrop.userData.cameraOccluder=true;root.add(backdrop);
  const boom=new CameraBoom(),focus=new T.Vector3(0,1.8,-74.05),camera=new T.Vector3(.0287438087,2.9980009998,-83.5);
  boom.setRoot(root);
  const ray=new T.Raycaster(focus,camera.clone().sub(focus).normalize(),.01,focus.distanceTo(camera));
  assert.ok(ray.intersectObject(backdrop).length>0,'precondition: reproduced camera lies behind backdrop');
  boom.resolve(camera,focus);
  assert.ok(camera.z > -80.1,`camera must remain in front of backdrop: ${camera.z}`);
  assert.equal(backdrop.material,material);assert.equal(material.transparent,false);assert.equal(material.opacity,1);
  ray.far=focus.distanceTo(camera);assert.equal(ray.intersectObject(backdrop).length,0);
  boom.clear();geometry.dispose();material.dispose();
});

test('tight architectural cutaways preserve shared originals, reuse clones, and dispose them exactly once on venue change',()=>{
  const root=new T.Group(),geometry=new T.BoxGeometry(8,4.4,.3),material=new T.MeshStandardMaterial({side:T.DoubleSide});
  const wall=new T.Mesh(geometry,material),neighbor=new T.Mesh(geometry,material);
  wall.position.set(0,2.2,2);neighbor.position.set(20,2.2,2);wall.userData.cameraOccluder=neighbor.userData.cameraOccluder=true;root.add(wall,neighbor);
  const boom=new CameraBoom(),focus=new T.Vector3(0,1.8,0);boom.setRoot(root);
  boom.resolve(new T.Vector3(0,5,10),focus);
  const faded=wall.material as T.Material;
  assert.notEqual(faded,material);assert.equal(faded.opacity,.12);assert.equal(faded.depthWrite,false);
  assert.equal(neighbor.material,material);assert.equal(material.opacity,1);assert.equal(material.transparent,false);
  let disposals=0;faded.addEventListener('dispose',()=>disposals++);
  for(let n=0;n<200;n++){boom.resolve(new T.Vector3(0,5,10),focus);assert.equal(wall.material,faded);}
  boom.setRoot(new T.Group());boom.clear();
  assert.equal(wall.material,material);assert.equal(disposals,1);assert.equal(wall.geometry,geometry);
  geometry.dispose();material.dispose();
});

test('untagged artwork and booth meshes do not change camera framing or materials',()=>{
  const root=new T.Group(),geometry=new T.BoxGeometry(8,4,.2),material=new T.MeshStandardMaterial(),mesh=new T.Mesh(geometry,material);
  mesh.position.z=2;root.add(mesh);
  const boom=new CameraBoom(),camera=new T.Vector3(0,4,10),before=camera.clone();boom.setRoot(root);boom.resolve(camera,new T.Vector3(0,1.8,0));
  assert.deepEqual(camera,before);assert.equal(mesh.material,material);
  boom.clear();geometry.dispose();material.dispose();
});
