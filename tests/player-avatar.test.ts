import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createProceduralAvatar,PLAYER_AVATAR_SHAPE} from '../src/player-avatar';

test('shared procedural avatar preserves player proportions and exposes shirt and label hooks',()=>{
  const avatar=createProceduralAvatar({color:'#ed6835',label:'YOU',
    createHead(parent,shape){const mesh=new THREE.Mesh(new THREE.SphereGeometry(shape.radius,shape.widthSegments,shape.heightSegments),new THREE.MeshBasicMaterial());mesh.position.set(...shape.position);parent.add(mesh);return mesh;},
    createBox(parent,position,size,color){const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color}));mesh.position.set(...position);mesh.scale.set(...size);parent.add(mesh);return mesh;},
    createLabel(parent,label,color,shape){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(...shape.size),new THREE.MeshBasicMaterial({color}));mesh.position.set(...shape.position);mesh.userData.label=label;parent.add(mesh);return mesh;},
  });
  const bounds=new THREE.Box3().setFromObject(avatar),size=bounds.getSize(new THREE.Vector3()),parts=avatar.userData.avatarParts;
  assert.ok(Math.abs(size.y-1.86)<1e-8);
  assert.equal(bounds.min.y,0);
  assert.ok(Math.abs(size.x-1.03)<1e-8);
  assert.ok(Math.abs(size.z-.437486)<1e-6);
  assert.equal(parts.shirtMeshes.length,3);
  assert.equal(parts.labelPlane.userData.label,'YOU');
  assert.deepEqual(parts.labelPlane.position.toArray(),[...PLAYER_AVATAR_SHAPE.label.position]);
  assert.deepEqual(parts.shirtMeshes[0].scale.toArray(),[...PLAYER_AVATAR_SHAPE.shirt[0].size]);
  avatar.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(material=>material.dispose());}});
});
