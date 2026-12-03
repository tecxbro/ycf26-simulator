import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createStreetVegetation,fitRosette,ROSETTE_SITES,STREET_TREE_SITES} from '../src/street-vegetation';

function fixture(){const scene=new T.Group(),geometry=new T.BoxGeometry(2,2,2),map=new T.Texture();const material=new T.MeshStandardMaterial({map});scene.add(new T.Mesh(geometry,material));return{scene,geometry,material,map};}

test('rosette fit is uniform and grounded within the reusable visual envelope',()=>{
  const bounds=new T.Box3(new T.Vector3(-2,-1,-3),new T.Vector3(2,4,3));
  const transform=fitRosette(bounds),fitted=bounds.clone().applyMatrix4(transform),size=fitted.getSize(new T.Vector3());
  assert.equal(transform.elements[0],transform.elements[5]);assert.equal(transform.elements[5],transform.elements[10]);
  assert.equal(fitted.min.y,0);assert.ok(size.x<=1.4&&size.y<=1.3&&size.z<=1.4);
  assert.throws(()=>fitRosette(new T.Box3()));
});

test('original sparse vegetation has no raised planters and releases resources once',async()=>{
  const vegetation=createStreetVegetation(),resources=new Set<T.BufferGeometry|T.Material>(),counts=new Map<object,number>();
  assert.equal(await vegetation.ready,'fallback');
  vegetation.root.traverse(o=>{if(!(o instanceof T.Mesh))return;resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])resources.add(m);assert.notEqual(o.geometry.type,'IcosahedronGeometry');});
  for(const r of resources)r.addEventListener('dispose',()=>counts.set(r,(counts.get(r)??0)+1));
  assert.equal(vegetation.root.getObjectByName('Original sword-leaf plant fallback')!.visible,true);
  assert.deepEqual(STREET_TREE_SITES.map(s=>[s.x,s.z]),[[-31,-8],[-3,-8],[32,-8]],'all retained collider sites remain visibly planted');
  assert.equal((vegetation.root.getObjectByName('Flush soil tree pits')as T.InstancedMesh).count,3);
  assert.ok(new T.Box3().setFromObject(vegetation.root).max.y>3.5,'slender branches and individual leaves, not ankle-height balls');
  vegetation.dispose();vegetation.dispose();for(const r of resources)assert.equal(counts.get(r),1);
});

test('a failed optional plant request keeps the authored fallback visible',async()=>{
  const vegetation=createStreetVegetation({rosetteUrl:'/missing.glb',load:async()=>{throw new Error('offline');}});
  assert.equal(await vegetation.ready,'fallback');assert.equal(vegetation.root.getObjectByName('Original sword-leaf plant fallback')!.visible,true);vegetation.dispose();
});

test('loaded plants replace only fallback plants and release shared source assets once',async()=>{
  const f=fixture(),counts=new Map<object,number>();for(const r of [f.geometry,f.material,f.map])r.addEventListener('dispose',()=>counts.set(r,(counts.get(r)??0)+1));
  const vegetation=createStreetVegetation({rosetteUrl:'/plant.glb',load:async()=>f});
  assert.equal(await vegetation.ready,'loaded');assert.equal(vegetation.root.getObjectByName('Original sword-leaf plant fallback')!.visible,false);
  const instances=vegetation.root.getObjectByName('fal original reusable rosette') as T.InstancedMesh;
  assert.equal(instances.count,ROSETTE_SITES.length);assert.ok(vegetation.root.getObjectByName('Discrete olive-green leaves'));
  vegetation.dispose();vegetation.dispose();for(const r of [f.geometry,f.material,f.map])assert.equal(counts.get(r),1);
});

test('a late plant result cannot resurrect a disposed street',async()=>{
  const f=fixture();let resolve!:(value:typeof f)=>void,geometryDisposals=0;f.geometry.addEventListener('dispose',()=>geometryDisposals++);
  const vegetation=createStreetVegetation({rosetteUrl:'/plant.glb',load:()=>new Promise(r=>{resolve=r;})});
  await Promise.resolve();vegetation.dispose();resolve(f);assert.equal(await vegetation.ready,'disposed');assert.equal(vegetation.root.children.length,0);assert.equal(geometryDisposals,1);
});

test('material registration failure cannot hide fallback or leak the imported plant',async()=>{
  const f=fixture();let released=0;f.material.addEventListener('dispose',()=>released++);
  const vegetation=createStreetVegetation({rosetteUrl:'/plant.glb',load:async()=>f,onMaterial:material=>{if(material===f.material)throw new Error('hook unavailable');}});
  assert.equal(await vegetation.ready,'fallback');assert.equal(vegetation.root.getObjectByName('Original sword-leaf plant fallback')!.visible,true);vegetation.dispose();assert.equal(released,1);
});
