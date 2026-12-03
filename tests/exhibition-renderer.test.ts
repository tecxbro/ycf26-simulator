import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createExhibitionLayouts } from '../src/exhibition-module/layout';
import { ExhibitionRenderer } from '../src/exhibition-module/renderer';
import { selectionIdForExhibitionHit } from '../src/world';

test('approved exact-match founder portraits load from local booth assets and remain founder-pickable', async () => {
  const record={id:'portrait-renderer-fixture',name:'Portrait renderer fixture',founders:[{id:'runtime-founder',founderId:'portrait-source-founder',name:'Portrait Founder'}]};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const pending:Array<{url:string;resolve:(texture:THREE.Texture)=>void}>=[];
  const artifact={schemaVersion:1,records:[{
    founderId:'portrait-source-founder',companyId:record.id,companyName:record.name,founderName:'Portrait Founder',role:'Founder',
    identitySource:{companyProfileUrl:'https://source.example.test/companies/portrait',companyProfileHttpStatus:200,founderProfileUrl:'https://source.example.test/founders/portrait',founderProfileHttpStatus:200},
    portrait:{candidatePhotoUrl:'https://images.example.test/portrait-founder.jpg',assetPath:'/founder-portraits/portrait-renderer-fixture.webp',sourcePageUrl:'https://source.example.test/founders/portrait',identityMatch:{confidenceLevel:'high',imageContentVisuallyVerified:true},imageAssociationEvidence:{matchType:'founder-profile-image-alt',imageAltText:'Portrait Founder, Founder of Portrait renderer fixture'},allowedUseVerified:true,permittedUseEvidenceUrl:'https://rights.example.test/portrait',canDisplay:true},
  }]};
  const renderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1,founderPortraitArtifact:artifact,textureLoader:{loadAsync:(url:string)=>new Promise(resolve=>pending.push({url,resolve}))}});
  renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
  assert.deepEqual(pending.map(item=>item.url),['/founder-portraits/portrait-renderer-fixture.webp']);
  const texture=new THREE.Texture();let disposals=0;texture.addEventListener('dispose',()=>disposals++);
  pending[0].resolve(texture);
  await new Promise(resolve=>setImmediate(resolve));
  const group=renderer.root.getObjectByName(`booth-detail:${record.id}`)!;
  const photo=group.children.find(child=>child.name==='exhibition-founder-photo') as THREE.Mesh<THREE.PlaneGeometry>;
  assert.ok(photo);
  assert.equal((photo.material as THREE.MeshBasicMaterial).map,texture);
  assert.equal(photo.userData.avatarPart,'portrait');
  assert.equal(photo.userData.companyId,record.id);
  const hit=renderer.resolveHit(photo)!;
  assert.equal(hit.kind,'founder');
  assert.equal(hit.founderId,'runtime-founder');
  assert.equal(selectionIdForExhibitionHit(hit),'company:portrait-renderer-fixture');
  renderer.dispose();
  assert.equal(disposals,1);

  const mismatchedRecord={...record,founders:[{...record.founders[0],founderId:'different-source-founder'}]};
  const mismatchedLayouts=createExhibitionLayouts([mismatchedRecord]);
  const mismatchedBooth=mismatchedLayouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const mismatchedRenderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts:mismatchedLayouts,nearbyRadius:1,founderPortraitArtifact:artifact});
  mismatchedRenderer.update({venueId:'iron-works',x:mismatchedBooth.x,z:mismatchedBooth.z});
  assert.equal(mismatchedRenderer.stats().pendingTextures,0);
  assert.equal(mismatchedRenderer.root.getObjectByName(`booth-detail:${record.id}`)?.children.some(child=>child.name==='exhibition-founder-photo'),false);
  mismatchedRenderer.dispose();
});

test('renderer bounds detail, uses world thumbnails, preserves hit IDs and releases late resources', async () => {
  const record={id:'renderer-fixture',name:'Renderer fixture',ycProfileUrl:'https://example.com/profile',founders:[{name:'Source founder',sourceFounderKey:'founder-1'}]};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get('renderer-fixture')!;
  const pending:Array<{url:string;resolve:(texture:THREE.Texture)=>void}>=[];
  const loader={loadAsync:(url:string)=>new Promise<THREE.Texture>(resolve=>pending.push({url,resolve}))};
  let hardwareDisposed=0,merchDisposed=0;
  const renderer=new ExhibitionRenderer({
    scene:new THREE.Scene(),layouts,nearbyRadius:1,textureLoader:loader,
    artwork:[{companyId:'renderer-fixture',kind:'original-typographic',posterWorldUrl:'/exhibitor-art/renderer-fixture-poster-world.png',posterWorldWidth:300,posterWorldHeight:200,rollupWorldUrl:'/exhibitor-art/renderer-fixture-rollup-world.png',rollupWorldWidth:240,rollupWorldHeight:380,posterUrl:'/full-resolution.png'}],
    hardware:{kindsByProfileUrl:new Map([[record.ycProfileUrl,'robot-arm']]),createHardwareDisplay:()=>{const group=new THREE.Group();group.userData.hardwareDisplayNotice=true;return group;},disposeHardwareDisplay:()=>hardwareDisposed++},
    merch:{createFounderMerch:()=>new THREE.Group(),createDeskMerch:()=>new THREE.Group(),disposeMerch:()=>merchDisposed++},
  });
  const stats=renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
  assert.equal(stats.boothCount,1);
  assert.equal(stats.detailedBoothCount,1);
  assert.equal(stats.maxDetailedBooths,12);
  assert.equal(stats.activeTextures,0);
  assert.equal(stats.pendingTextures,2);
  assert.ok(renderer.lowDetailMeshes.some(mesh=>mesh.name==='exhibition-stands'));
  assert.ok(renderer.lowDetailMeshes.some(mesh=>mesh.name==='exhibition-curtains'));
  assert.equal(renderer.getRuntimeColliders('iron-works').length, layouts.get('iron-works')!.obstacles.length);
  assert.equal(renderer.proximityTargets.filter(target=>target.kind==='founder').length,1);
  assert.equal(renderer.proximityTargets.find(target=>target.kind==='founder')?.founderId,'founder-1');
  assert.deepEqual(pending.map(item=>item.url).sort(),['/exhibitor-art/renderer-fixture-poster-world.png','/exhibitor-art/renderer-fixture-rollup-world.png']);
  assert.deepEqual(renderer.resolveHit(renderer.lowDetailMeshes[0],0),{kind:'company',companyId:'renderer-fixture',venueId:'iron-works',approach:booth.approach,floorY:booth.floorY});
  const founderMesh=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-founder-shirts')!;
  assert.deepEqual(renderer.resolveHit(founderMesh,0),{kind:'founder',companyId:'renderer-fixture',founderId:'founder-1',founderIndex:0,venueId:'iron-works',approach:booth.approach,floorY:booth.floorY,founder:{name:'Source founder',sourceFounderKey:'founder-1'}});
  assert.equal(selectionIdForExhibitionHit(renderer.resolveHit(founderMesh,0)!), 'company:renderer-fixture','founder hit opens the startup card');
  const evicted=renderer.update({venueId:'iron-works',x:booth.x+10,z:booth.z+10});
  assert.equal(evicted.detailedBoothCount,0);
  assert.equal(evicted.activeTextures,0);
  assert.equal(evicted.pendingTextures,2);
  const disposed=Array.from({length:2},()=>{const texture=new THREE.Texture();let count=0;texture.addEventListener('dispose',()=>count++);return {texture,get count(){return count;}};});
  pending.forEach((item,index)=>item.resolve(disposed[index].texture));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(disposed.map(item=>item.count),[1,1]);
  assert.equal(renderer.stats().pendingTextures,0);
  assert.equal(hardwareDisposed,1);
  assert.equal(merchDisposed,1);
  renderer.dispose();
});

test('art uses shared front/back textures and remains readable and ray-pickable from both aisles', async () => {
  const record={id:'art-fixture',name:'Art fixture',founders:[{id:'art-founder',name:'Art founder'}]};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const pending:Array<{url:string;resolve:(texture:THREE.Texture)=>void}>=[];
  const loadedTextures:Array<{texture:THREE.Texture;disposals:number}> = [];
  const renderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1,textureLoader:{loadAsync:(url:string)=>new Promise(resolve=>pending.push({url,resolve}))},artwork:[{companyId:record.id,kind:'original-typographic',posterWorldUrl:'/exhibitor-art/poster.png',posterWorldDimensions:{width:300,height:200},rollupWorldUrl:'/exhibitor-art/rollup.png',rollupWorldDimensions:{width:240,height:380}}]});
  renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
  pending.forEach(item=>{const texture=new THREE.Texture();const entry={texture,disposals:0};texture.addEventListener('dispose',()=>entry.disposals++);loadedTextures.push(entry);item.resolve(texture);});
  await new Promise(resolve=>setImmediate(resolve));
  const group=renderer.root.getObjectByName(`booth-detail:${record.id}`)!;
  const poster=group.children.find(child=>child.userData.artRole==='poster') as THREE.Mesh<THREE.PlaneGeometry>;
  const rollup=group.children.find(child=>child.userData.artRole==='rollup'&&child.userData.artFace==='front') as THREE.Mesh<THREE.PlaneGeometry>;
  const reverseRollup=group.children.find(child=>child.userData.artRole==='rollup'&&child.userData.artFace==='back') as THREE.Mesh<THREE.PlaneGeometry>;
  assert.ok(poster&&rollup&&reverseRollup);
  assert.equal(poster.userData.artFace,'front');
  assert.ok(poster.position.z>booth.standOffsetZ+booth.standDepth/2);
  assert.ok(poster.position.y-poster.geometry.parameters.height/2>1.86,'company identity stays above the full-height founder heads');
  assert.ok(rollup.position.z>booth.standOffsetZ+booth.standDepth/2);
  assert.ok(poster.geometry.parameters.width<=booth.boothWidth);
  assert.ok(rollup.geometry.parameters.width<=booth.standWidth);
  assert.ok(Math.abs(poster.geometry.parameters.width/poster.geometry.parameters.height-3/2)<1e-6);
  assert.ok(rollup.position.z<poster.position.z);
  assert.equal(rollup.geometry.parameters.width/rollup.geometry.parameters.height,12/19);
  assert.equal(reverseRollup.geometry.parameters.width/ reverseRollup.geometry.parameters.height,12/19);
  assert.equal((rollup.material as THREE.MeshBasicMaterial).map,(reverseRollup.material as THREE.MeshBasicMaterial).map);
  assert.equal(reverseRollup.rotation.y,Math.PI);
  assert.equal(reverseRollup.position.z,booth.curtainOffsetZ-booth.curtainDepth/2-.02);
  assert.equal(reverseRollup.userData.companyId,rollup.userData.companyId);
  assert.equal(reverseRollup.userData.artRole,rollup.userData.artRole);
  assert.equal(reverseRollup.userData.exhibitionHitTarget,rollup.userData.exhibitionHitTarget);
  assert.equal(renderer.resolveHit(poster)?.kind,'company-cover');
  assert.equal(renderer.resolveHit(rollup)?.kind,'company-cover');
  assert.equal(renderer.resolveHit(reverseRollup)?.kind,'company-cover');
  assert.equal(selectionIdForExhibitionHit(renderer.resolveHit(poster)!),`company:${record.id}`);
  const tableMesh=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-tables')!;
  assert.equal(selectionIdForExhibitionHit(renderer.resolveHit(tableMesh,0)!),`company:${record.id}`);
  const raycaster=new THREE.Raycaster(),playerEyeY=1.5;
  renderer.root.updateMatrixWorld(true);
  for(const plane of [poster,rollup]){
    const point=plane.getWorldPosition(new THREE.Vector3());
    raycaster.set(new THREE.Vector3(point.x,point.y,point.z+1),new THREE.Vector3(0,0,-1));
    assert.ok(raycaster.intersectObject(plane).length>0);
    assert.equal(renderer.resolveHit(plane)?.companyId,record.id);
    assert.equal(selectionIdForExhibitionHit(renderer.resolveHit(plane)!),`company:${record.id}`);
  }
  const founder=booth.founderPlacements[0];
  raycaster.set(new THREE.Vector3(founder.x,1.4,founder.z+2),new THREE.Vector3(0,0,-1));
  const avatarHit=raycaster.intersectObjects([...renderer.lowDetailMeshes,poster,rollup,reverseRollup],true)
    .map(hit=>({target:renderer.resolveHit(hit.object,hit.instanceId)}))
    .find(result=>result.target);
  assert.equal(avatarHit?.target?.kind,'founder','avatar is the first targeted surface before its company cover');
  assert.equal(avatarHit?.target?.founderId,'art-founder');
  assert.equal(selectionIdForExhibitionHit(avatarHit!.target!),`company:${record.id}`);
  const reversePoint=reverseRollup.getWorldPosition(new THREE.Vector3());
  raycaster.set(new THREE.Vector3(reversePoint.x,playerEyeY,reversePoint.z-1),new THREE.Vector3(0,0,1));
  const rearHits=raycaster.intersectObjects([...renderer.lowDetailMeshes,reverseRollup],false);
  assert.equal(rearHits[0]?.object,reverseRollup);
  const frontPoint=poster.getWorldPosition(new THREE.Vector3());frontPoint.x+=.45;
  raycaster.set(new THREE.Vector3(frontPoint.x,frontPoint.y,frontPoint.z+1),new THREE.Vector3(0,0,-1));
  const frontHits=raycaster.intersectObjects([...renderer.lowDetailMeshes,poster],false);
  assert.equal(frontHits[0]?.object,poster);
  assert.equal(renderer.resolveHit(reverseRollup)?.companyId,record.id);
  assert.equal(renderer.stats().pendingTextures,0);
  assert.equal(renderer.stats().activeTextures,2);
  renderer.dispose();
  assert.deepEqual(loadedTextures.map(item=>item.disposals),[1,1]);
});

test('curtains share dark pleated instanced geometry within original extents and retain hit IDs', () => {
  const records=Array.from({length:4},(_,index)=>({id:`curtain-${index}`}));
  const layouts=createExhibitionLayouts(records);
  const booths=layouts.get('iron-works')!.booths;
  const scene=new THREE.Scene();
  const renderer=new ExhibitionRenderer({scene,layouts});
  renderer.update({venueId:'iron-works',x:booths[0].x,z:booths[0].z});
  const curtain=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-curtains')!;
  assert.ok(curtain);
  assert.equal(curtain.count,booths.filter(booth=>booth.curtainWidth>0&&booth.curtainDepth>0).length);
  const bounds=curtain.geometry.boundingBox??new THREE.Box3().setFromBufferAttribute(curtain.geometry.getAttribute('position') as THREE.BufferAttribute);
  assert.deepEqual(bounds.min.toArray(),[-.5,-.5,-.5]);
  assert.deepEqual(bounds.max.toArray(),[.5,.5,.5]);
  const material=curtain.material as THREE.MeshStandardMaterial;
  assert.equal(material.color.getHexString(),'292c28');
  assert.equal(material.roughness,.98);
  assert.equal(material.side,THREE.DoubleSide);
  const curtainBooths=booths.filter(booth=>booth.curtainWidth>0&&booth.curtainDepth>0);
  for(let index=0;index<curtain.count;index++){
    const matrix=new THREE.Matrix4();curtain.getMatrixAt(index,matrix);
    const scale=new THREE.Vector3().setFromMatrixScale(matrix);
    assert.ok(Math.abs(scale.x-curtainBooths[index].curtainWidth)<1e-6);
    assert.ok(Math.abs(scale.y-2.2)<1e-6);
    assert.ok(Math.abs(scale.z-curtainBooths[index].curtainDepth)<1e-6);
    assert.equal(renderer.resolveHit(curtain,index)?.companyId,curtainBooths[index].companyId);
  }
  let geometryDisposals=0;curtain.geometry.addEventListener('dispose',()=>geometryDisposals++);
  renderer.dispose();
  assert.equal(geometryDisposals,1);
});

test('camera occluders are stable and cut away only the selected company instances',()=>{
  const records=[
    {id:'camera-cutaway-a',name:'Camera cutaway A',founders:[{name:'Founder A',sourceFounderKey:'founder-a'}]},
    {id:'camera-cutaway-b',name:'Camera cutaway B'},
  ];
  const layouts=createExhibitionLayouts(records),layout=layouts.get('iron-works')!;
  const boothA=layout.byCompanyId.get('camera-cutaway-a')!,boothB=layout.byCompanyId.get('camera-cutaway-b')!;
  const renderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1});
  const occluders=renderer.getCameraOccluders('iron-works');
  assert.equal(occluders,renderer.getCameraOccluders('iron-works'));
  const occluderA=occluders.find(item=>item.companyId===boothA.companyId)!;
  assert.equal(occluderA,renderer.getCameraOccluders('iron-works').find(item=>item.companyId===boothA.companyId));
  assert.equal(occluderA.bounds.length,4);
  const sizes=occluderA.bounds.map(box=>box.getSize(new THREE.Vector3()));
  assert.ok(sizes.some(size=>Math.abs(size.x-boothA.curtainWidth)<1e-6&&Math.abs(size.y-2.2)<1e-6&&Math.abs(size.z-boothA.curtainDepth)<1e-6));
  assert.ok(sizes.some(size=>Math.abs(size.x-boothA.standWidth)<1e-6&&Math.abs(size.y-2.9)<1e-6&&Math.abs(size.z-Math.max(boothA.standDepth,.04))<1e-6));
  const curtain=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-curtains')!;
  const stand=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-stands')!;
  const table=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-tables')!;
  const founders=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-founder-shirts')!;
  const curtainIndex=(companyId:string)=>Array.from({length:curtain.count},(_,index)=>index).find(index=>renderer.resolveHit(curtain,index)?.companyId===companyId)!;
  const standIndexA=layout.booths.findIndex(booth=>booth.companyId===boothA.companyId),standIndexB=layout.booths.findIndex(booth=>booth.companyId===boothB.companyId);
  const curtainIndexA=curtainIndex(boothA.companyId),curtainIndexB=curtainIndex(boothB.companyId);
  const matrixAt=(mesh:THREE.InstancedMesh,index:number)=>{const matrix=new THREE.Matrix4();mesh.getMatrixAt(index,matrix);return matrix;};
  const originalStandA=matrixAt(stand,standIndexA),originalCurtainA=matrixAt(curtain,curtainIndexA);
  const originalStandB=matrixAt(stand,standIndexB),originalCurtainB=matrixAt(curtain,curtainIndexB);
  const originalTable=matrixAt(table,standIndexA),originalFounder=matrixAt(founders,0);
  stand.computeBoundingBox();stand.computeBoundingSphere();curtain.computeBoundingBox();curtain.computeBoundingSphere();
  renderer.update({venueId:'iron-works',x:boothA.x,z:boothA.z});
  assert.equal(renderer.getCameraOccluders('iron-works'),occluders);
  occluderA.setCutaway(true);occluderA.setCutaway(true);
  assert.equal(stand.boundingBox,null);assert.equal(stand.boundingSphere,null);
  assert.equal(curtain.boundingBox,null);assert.equal(curtain.boundingSphere,null);
  stand.computeBoundingBox();stand.computeBoundingSphere();curtain.computeBoundingBox();curtain.computeBoundingSphere();
  const hiddenScale=new THREE.Vector3();
  hiddenScale.setFromMatrixScale(matrixAt(stand,standIndexA));
  assert.deepEqual(hiddenScale.toArray(),[0,0,0]);
  hiddenScale.setFromMatrixScale(matrixAt(curtain,curtainIndexA));
  assert.deepEqual(hiddenScale.toArray(),[0,0,0]);
  assert.ok(matrixAt(stand,standIndexB).equals(originalStandB));
  assert.ok(matrixAt(curtain,curtainIndexB).equals(originalCurtainB));
  assert.ok(matrixAt(table,standIndexA).equals(originalTable));
  assert.ok(matrixAt(founders,0).equals(originalFounder));
  assert.equal(renderer.resolveHit(stand,standIndexA)?.companyId,boothA.companyId);
  assert.equal(renderer.resolveHit(curtain,curtainIndexA)?.companyId,boothA.companyId);
  occluderA.setCutaway(false);
  assert.equal(stand.boundingBox,null);assert.equal(stand.boundingSphere,null);
  assert.equal(curtain.boundingBox,null);assert.equal(curtain.boundingSphere,null);
  assert.ok(matrixAt(stand,standIndexA).equals(originalStandA));
  assert.ok(matrixAt(curtain,curtainIndexA).equals(originalCurtainA));
  occluderA.setCutaway(true);
  renderer.update({venueId:'yc-580',x:0,z:0});
  assert.ok(matrixAt(stand,standIndexA).equals(originalStandA));
  assert.ok(matrixAt(curtain,curtainIndexA).equals(originalCurtainA));
  occluderA.setCutaway(true);
  renderer.dispose();
  assert.ok(matrixAt(stand,standIndexA).equals(originalStandA));
  assert.ok(matrixAt(curtain,curtainIndexA).equals(originalCurtainA));
});

test('camera cutaway keeps late-loaded front and reverse artwork hidden until cleared or venue change',async()=>{
  const record={id:'camera-late-art',name:'Camera late art'};
  const layouts=createExhibitionLayouts([record]),booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const pending:Array<{resolve:(texture:THREE.Texture)=>void}>=[];
  const renderer=new ExhibitionRenderer({
    scene:new THREE.Scene(),layouts,nearbyRadius:1,
    textureLoader:{loadAsync:()=>new Promise(resolve=>pending.push({resolve}))},
    artwork:[{companyId:record.id,kind:'original-typographic',posterWorldUrl:'/exhibitor-art/poster.png',rollupWorldUrl:'/exhibitor-art/rollup.png'}],
  });
  renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
  const occluder=renderer.getCameraOccluders('iron-works').find(item=>item.companyId===record.id)!;
  const hasBounds=(x:number,y:number,z:number,width:number,height:number,depth:number)=>occluder.bounds.some(box=>{
    const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    return Math.abs(center.x-x)<1e-6&&Math.abs(center.y-y)<1e-6&&Math.abs(center.z-z)<1e-6&&Math.abs(size.x-width)<1e-6&&Math.abs(size.y-height)<1e-6&&Math.abs(size.z-depth)<1e-6;
  });
  assert.equal(occluder.bounds.length,7);
  assert.ok(hasBounds(booth.x,booth.floorY+2.35,booth.z+booth.standOffsetZ+booth.standDepth/2+.03,1.2,.8,.02));
  assert.ok(hasBounds(booth.x,booth.floorY+.95,booth.z+booth.standOffsetZ+booth.standDepth/2+.02,1.2,1.9,.02));
  assert.ok(hasBounds(booth.x,booth.floorY+.95,booth.z+booth.curtainOffsetZ-booth.curtainDepth/2-.02,1.2,1.9,.02));
  const stand=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-stands')!;
  const standIndex=layouts.get('iron-works')!.booths.findIndex(item=>item.companyId===record.id);
  const originalStand=new THREE.Matrix4();stand.getMatrixAt(standIndex,originalStand);
  occluder.setCutaway(true);
  assert.equal(renderer.stats().pendingTextures,2);
  pending.forEach(item=>item.resolve(new THREE.Texture()));
  await new Promise(resolve=>setImmediate(resolve));
  const detail=renderer.root.getObjectByName(`booth-detail:${record.id}`)!;
  const artFaces=detail.children.filter(object=>object.userData.artRole==='poster'||object.userData.artRole==='rollup');
  assert.equal(artFaces.length,3);
  assert.ok(artFaces.every(object=>!object.visible));
  occluder.setCutaway(false);
  assert.ok(artFaces.every(object=>object.visible));
  occluder.setCutaway(true);
  renderer.update({venueId:'yc-580',x:0,z:0});
  assert.ok(artFaces.every(object=>object.visible));
  const restoredStand=new THREE.Matrix4();stand.getMatrixAt(standIndex,restoredStand);
  assert.ok(restoredStand.equals(originalStand));
  renderer.dispose();
});

test('restored curtain instances remain ray-pickable after bounds are first computed cut away',()=>{
  const records=Array.from({length:40},(_,index)=>({id:`bounds-${index}`,name:`Bounds ${index}`}));
  const layouts=createExhibitionLayouts(records,undefined,{'yc-580':40,'yc-560':0,'iron-works':0});
  const layout=layouts.get('yc-580')!,scene=new THREE.Scene();
  const renderer=new ExhibitionRenderer({scene,layouts,nearbyRadius:1});
  const targetId='bounds-26',targetBooth=layout.byCompanyId.get(targetId)!;
  renderer.update({venueId:'yc-580',x:targetBooth.x,z:targetBooth.z});
  const curtain=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-curtains'&&mesh.parent?.name==='exhibition-venue:yc-580')!;
  const targetIndex=Array.from({length:curtain.count},(_,index)=>index).find(index=>renderer.resolveHit(curtain,index)?.companyId===targetId)!;
  const cutawayIds=['bounds-26','bounds-27','bounds-28','bounds-6','bounds-12'];
  const cutaways=cutawayIds.map(companyId=>renderer.getCameraOccluders('yc-580').find(item=>item.companyId===companyId)!);
  assert.equal(curtain.boundingSphere,null);
  cutaways.forEach(occluder=>occluder.setCutaway(true));
  curtain.computeBoundingSphere();
  assert.notEqual(curtain.boundingSphere,null);
  cutaways.forEach(occluder=>occluder.setCutaway(false));
  assert.equal(curtain.boundingSphere,null);
  scene.updateMatrixWorld(true);
  const raycaster=new THREE.Raycaster(new THREE.Vector3(targetBooth.x,targetBooth.floorY+1.1,targetBooth.z+targetBooth.curtainOffsetZ+5),new THREE.Vector3(0,0,-1));
  assert.ok(raycaster.intersectObject(curtain).some(hit=>hit.instanceId===targetIndex));
  renderer.dispose();
});

test('dispose restores a cut-away booth before releasing its mounted art',async()=>{
  const record={id:'camera-dispose-art',name:'Camera dispose art'};
  const layouts=createExhibitionLayouts([record]),booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const renderer=new ExhibitionRenderer({
    scene:new THREE.Scene(),layouts,nearbyRadius:1,
    textureLoader:{loadAsync:async()=>new THREE.Texture()},
    artwork:[{companyId:record.id,kind:'original-typographic',posterWorldUrl:'/exhibitor-art/poster.png'}],
  });
  renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
  const occluder=renderer.getCameraOccluders('iron-works').find(item=>item.companyId===record.id)!;
  const stand=renderer.lowDetailMeshes.find(mesh=>mesh.name==='exhibition-stands')!;
  const standIndex=layouts.get('iron-works')!.booths.findIndex(item=>item.companyId===record.id);
  const originalStand=new THREE.Matrix4();stand.getMatrixAt(standIndex,originalStand);
  occluder.setCutaway(true);
  await new Promise(resolve=>setImmediate(resolve));
  const detail=renderer.root.getObjectByName(`booth-detail:${record.id}`)!;
  const artFaces=detail.children.filter(object=>object.userData.artRole==='poster');
  assert.equal(artFaces.length,2);
  assert.ok(artFaces.every(object=>!object.visible));
  renderer.dispose();
  assert.ok(artFaces.every(object=>object.visible));
  const restoredStand=new THREE.Matrix4();stand.getMatrixAt(standIndex,restoredStand);
  assert.ok(restoredStand.equals(originalStand));
});

test('missing and failed artwork show company-name branding on both aisle-facing surfaces', async () => {
  const record={id:'fallback-fixture',name:'Fallback fixture'};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const context={fillStyle:'',font:'',textAlign:'',textBaseline:'',fillRect:()=>{},fillText:()=>{}};
  const documentDescriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>context})}});
  const makeRenderer=(textureLoader?:{loadAsync:(url:string)=>Promise<THREE.Texture>})=>new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1,textureLoader});
  try{
    const missing=makeRenderer();missing.update({venueId:'iron-works',x:booth.x,z:booth.z});
    const missingDetail=missing.root.getObjectByName(`booth-detail:${record.id}`)!;
    const missingFaces:THREE.Mesh[]=[],collectMissing=(object:THREE.Object3D)=>{if(object.userData.artRole==='fallback-branding')missingFaces.push(object as THREE.Mesh);};
    missingDetail.traverse(collectMissing);
    assert.equal(missingFaces.length,2);
    assert.ok(missingFaces.every(face=>face.visible));
    assert.ok(missingFaces.every(face=>missing.resolveHit(face)?.kind==='company-cover'));
    assert.equal((missingFaces[0].material as THREE.MeshBasicMaterial).map,(missingFaces[1].material as THREE.MeshBasicMaterial).map);
    const missingTexture=(missingFaces[0].material as THREE.MeshBasicMaterial).map!;let missingTextureDisposals=0;missingTexture.addEventListener('dispose',()=>missingTextureDisposals++);
    const missingBack=missingFaces.find(face=>face.userData.artFace==='back')!;
    assert.equal(missingBack.rotation.y,Math.PI);
    assert.equal(missingBack.position.z,booth.curtainOffsetZ-booth.curtainDepth/2-.02);
    assert.equal(missing.resolveHit(missingBack)?.companyId,record.id);
    const missingOccluder=missing.getCameraOccluders('iron-works').find(item=>item.companyId===record.id)!;
    missingOccluder.setCutaway(true);
    assert.ok(missingFaces.every(face=>!face.visible));
    missingOccluder.setCutaway(false);
    assert.ok(missingFaces.every(face=>face.visible));
    missing.dispose();
    assert.equal(missingTextureDisposals,1);

    let failedLoads=0;
    const failed=new ExhibitionRenderer({
      scene:new THREE.Scene(),layouts,nearbyRadius:1,
      textureLoader:{loadAsync:async(url:string)=>{failedLoads++;assert.equal(url,'/exhibitor-art/fail.png');throw new Error('offline');}},
      artwork:[{companyId:record.id,kind:'original-typographic',posterWorldUrl:'/exhibitor-art/fail.png'}],
    });
    failed.update({venueId:'iron-works',x:booth.x,z:booth.z});
    assert.equal(failedLoads,1);
    assert.equal(failed.stats().pendingTextures,1);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(failedLoads,1);
    assert.equal(failed.stats().pendingTextures,0);
    const failedDetail=failed.root.getObjectByName(`booth-detail:${record.id}`)!;
    const failedFaces:THREE.Mesh[]=[];failedDetail.traverse(object=>{if(object.userData.artRole==='fallback-branding')failedFaces.push(object as THREE.Mesh);});
    assert.equal(failedFaces.length,2);
    assert.ok(failedFaces.every(face=>face.visible));
    assert.ok(failedFaces.every(face=>failed.resolveHit(face)?.kind==='company-cover'));
    assert.equal((failedFaces[0].material as THREE.MeshBasicMaterial).map,(failedFaces[1].material as THREE.MeshBasicMaterial).map);
    const failedTexture=(failedFaces[0].material as THREE.MeshBasicMaterial).map!;let failedTextureDisposals=0;failedTexture.addEventListener('dispose',()=>failedTextureDisposals++);
    const failedBack=failedFaces.find(face=>face.userData.artFace==='back')!;
    assert.equal(failed.resolveHit(failedBack)?.companyId,record.id);
    const failedOccluder=failed.getCameraOccluders('iron-works').find(item=>item.companyId===record.id)!;
    failedOccluder.setCutaway(true);
    assert.ok(failedFaces.every(face=>!face.visible));
    failedOccluder.setCutaway(false);
    assert.ok(failedFaces.every(face=>face.visible));
    failed.dispose();
    assert.equal(failedTextureDisposals,1);
  }finally{
    if(documentDescriptor)Object.defineProperty(globalThis,'document',documentDescriptor);else Reflect.deleteProperty(globalThis,'document');
  }
});

test('uncleared logos, unsafe local paths, and failed loads never create blank art or logo counts', async () => {
  const record={id:'logo-fixture',name:'Logo fixture'};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  let calls=0;
  const rejected=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1,textureLoader:{loadAsync:async()=>{calls++;throw new Error('offline');}},artwork:[{companyId:record.id,kind:'company-logo',posterWorldUrl:'/\\evil.example/logo.png',sourceUrl:'https://example.test/logo',permissionState:'unknown',reusePermission:'denied'}]});
  rejected.update({venueId:'iron-works',x:booth.x,z:booth.z});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,0);
  assert.equal(rejected.stats().logoEntries,0);
  assert.equal(rejected.stats().logosRendered,0);
  assert.equal(rejected.stats().pendingTextures,0);
  rejected.dispose();

  const failed=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1,textureLoader:{loadAsync:async()=>{throw new Error('offline');}},artwork:[{companyId:record.id,kind:'original-typographic',posterWorldUrl:'/exhibitor-art/poster.png'}]});
  failed.update({venueId:'iron-works',x:booth.x,z:booth.z});
  await new Promise(resolve=>setImmediate(resolve));
  const detail=failed.root.getObjectByName(`booth-detail:${record.id}`)!;
  assert.equal(detail.children.some(child=>child.userData.artRole),false);
  assert.equal(failed.stats().activeTextures,0);
  assert.equal(failed.stats().pendingTextures,0);
  assert.equal(failed.stats().logosRendered,0);
  failed.dispose();
});

test('oversized hardware and merch fit disjoint tabletop regions and garments resolve to stable founders', () => {
  const record={id:'fit-fixture',name:'Fit fixture',ycProfileUrl:'https://example.test/fit',founders:[{id:'f1',name:'One'},{id:'f2',name:'Two'},{id:'f3',name:'Three'}]};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const oversized=()=>{const group=new THREE.Group();group.add(new THREE.Mesh(new THREE.BoxGeometry(4,4,4),new THREE.MeshBasicMaterial()));return group;};
  let printsReleased=0;
  const renderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1,hardware:{kindsByProfileUrl:new Map([[record.ycProfileUrl,'robot-arm']]),createHardwareDisplay:oversized,disposeHardwareDisplay:()=>{}},merch:{acquireCompanyMerchPrint:()=>({texture:new THREE.Texture(),release:()=>printsReleased++}),createDeskMerch:oversized,disposeMerch:()=>{}}});
  renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
  const detail=renderer.root.getObjectByName(`booth-detail:${record.id}`)!;
  const hardware=detail.children.find(child=>child.userData.hardwareDisplayNotice)!,desk=detail.children.find(child=>child.userData.merchOwned&&!child.userData.founderId)!;
  const bounds=(object:THREE.Object3D)=>new THREE.Box3().setFromObject(object);
  const hardwareBox=bounds(hardware),deskBox=bounds(desk),size=(box:THREE.Box3)=>box.getSize(new THREE.Vector3());
  assert.ok(hardware.position.x<0&&desk.position.x>0);
  assert.ok(hardwareBox.max.x<deskBox.min.x);
  assert.ok(size(hardwareBox).x<=.82&&size(hardwareBox).z<=booth.boothDepth-.08);
  assert.ok(size(deskBox).x<=.82&&size(deskBox).z<=booth.boothDepth-.08);
  const garments=detail.children.filter(child=>child.name==='founder-company-label'&&child.userData.founderId);
  assert.equal(garments.length,3);
  for(const garment of garments){
    assert.ok(size(bounds(garment)).x<=booth.figureWidth/3-.025);
    assert.equal(renderer.resolveHit(garment)?.kind,'founder');
    assert.equal(renderer.resolveHit(garment)?.founderId,garment.userData.founderId);
  }
  renderer.dispose();
  assert.equal(printsReleased,3);
});

test('detail residency never exceeds twelve booths', () => {
  const records=Array.from({length:40},(_,index)=>({id:`fixture-${index}`}));
  const layouts=createExhibitionLayouts(records);
  const layout=layouts.get('iron-works')!;
  const renderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,nearbyRadius:1000,textureLoader:{loadAsync:async()=>new THREE.Texture()}});
  const stats=renderer.update({venueId:'iron-works',x:0,z:0});
  assert.ok(stats.detailedBoothCount<=12);
  assert.equal(stats.maxDetailedBooths,12);
  renderer.dispose();
});

test('only the active venue group is visible', () => {
  const layouts=createExhibitionLayouts([{id:'white-fixture'},{id:'orange-fixture'},{id:'hall-fixture'}],undefined,{'yc-580':1,'yc-560':1,'iron-works':1});
  const renderer=new ExhibitionRenderer({scene:new THREE.Scene(),layouts,textureLoader:{loadAsync:async()=>new THREE.Texture()}});
  renderer.update({venueId:'yc-560',x:0,z:0});
  assert.equal(renderer.root.children.filter(group=>group.visible).length,1);
  assert.equal(renderer.root.children.find(group=>group.visible)?.name,'exhibition-venue:yc-560');
  renderer.dispose();
});

test('company-page artwork loads the world poster URL rather than the profile image',async()=>{
  const record={id:'company-page-fixture',name:'Company page fixture',founders:[]};
  const layouts=createExhibitionLayouts([record]);
  const booth=layouts.get('iron-works')!.byCompanyId.get(record.id)!;
  const loaded:string[]=[];
  const renderer=new ExhibitionRenderer({
    scene:new THREE.Scene(),layouts,nearbyRadius:1,
    textureLoader:{loadAsync:async(url:string)=>{loaded.push(url);return new THREE.Texture();}},
    artwork:[{companyId:record.id,kind:'company-page',posterWorldUrl:'/exhibitor-art/company-specific/fixture-company-128/poster-world.png',posterWorldDimensions:{width:1280,height:800},posterUrl:'/exhibitor-art/company-specific/fixture-company-128/profile-inspection.png'}],
  });
  try{
    renderer.update({venueId:'iron-works',x:booth.x,z:booth.z});
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(loaded,['/exhibitor-art/company-specific/fixture-company-128/poster-world.png']);
    assert.ok(renderer.root.getObjectByName(`booth-detail:${record.id}`)?.children.some(child=>child.userData.artRole==='poster'));
  }finally{renderer.dispose();}
});
