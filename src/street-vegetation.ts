import * as T from 'three';

type MaterialHook = (material:T.MeshStandardMaterial|T.MeshBasicMaterial)=>void;
type Load = (url:string)=>Promise<{scene:T.Group}>;
type Options = {onMaterial?:MaterialHook; rosetteUrl?:string; load?:Load};

/** Invented game placements, not a survey of real planting or access. No new colliders. */
export const STREET_TREE_SITES = [{x:-31,z:-8,seed:17},{x:-3,z:-8,seed:37},{x:32,z:-8,seed:53}] as const;
export const ROSETTE_SITES = [-26,-21,-9,-4].map(x=>({x,z:-11.05}));
const UP=new T.Vector3(0,1,0);

export function fitRosette(bounds:T.Box3){
  const size=bounds.getSize(new T.Vector3());
  if(![...bounds.min,...bounds.max,...size].every(Number.isFinite)||Math.min(...size)<=1e-6)throw new Error('Invalid plant bounds');
  const scale=Math.min(1.4/size.x,1.3/size.y,1.4/size.z);
  const center=bounds.getCenter(new T.Vector3());
  return new T.Matrix4().makeScale(scale,scale,scale).multiply(new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
}

/** Branching trees, discrete leaves and low rosettes replace ball crowns and raised planters.
 * All fallback geometry is original; optional fal geometry is visual-only and fails open.
 */
export function createStreetVegetation(options:Options={}){
  const root=new T.Group();root.name='Sparse street vegetation';
  const fallback=new T.Group();fallback.name='Original sword-leaf plant fallback';root.add(fallback);
  const geometry=new Set<T.BufferGeometry>(),material=new Set<T.Material>();
  const generatedGeometry=new Set<T.BufferGeometry>(),generatedMaterials=new Set<T.Material>(),generatedTextures=new Set<T.Texture>();
  let disposed=false,sourceReleased=false,source:T.Group|undefined;
  const generatedInstances:T.InstancedMesh[]=[];
  function standard(color:string){const m=new T.MeshStandardMaterial({color,roughness:.94});material.add(m);options.onMaterial?.(m);return m;}
  const bark=standard('#6e6b57'),leaves=standard('#667a45'),plant=standard('#536347'),soil=standard('#6d6c58');
  function random(seed:number){let value=seed;return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};}
  function instanced(g:T.BufferGeometry,m:T.Material,matrices:T.Matrix4[],name:string,parent=root){
    geometry.add(g);const mesh=new T.InstancedMesh(g,m,matrices.length);mesh.name=name;
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.computeBoundingBox();mesh.computeBoundingSphere();parent.add(mesh);return mesh;
  }
  const branches:T.Matrix4[]=[],foliage:T.Matrix4[]=[];
  const dummy=new T.Object3D();
  function branch(a:T.Vector3,b:T.Vector3,r:number){
    dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(UP,b.clone().sub(a).normalize());dummy.scale.set(r,a.distanceTo(b),r);dummy.updateMatrix();branches.push(dummy.matrix.clone());
  }
  for(const site of STREET_TREE_SITES){
    const rng=random(site.seed),base=new T.Vector3(site.x,.17,site.z),top=base.clone().add(new T.Vector3(.07,2.8,0));
    branch(base,top,.12);
    for(let i=0;i<13;i++){
      const angle=i*2.39996,rad=.42+rng()*.65;
      const a=base.clone().add(new T.Vector3(.03,1.5+rng()*.8,0));
      const b=base.clone().add(new T.Vector3(Math.cos(angle)*rad,2.6+rng()*1.2,Math.sin(angle)*rad*.8));
      branch(a,b,.025+rng()*.02);
      // Small irregular leaf clusters with visible gaps, never a faceted solid canopy.
      for(let j=0;j<42;j++){
        dummy.position.copy(b).add(new T.Vector3((rng()-.5)*.9,(rng()-.5)*.65,(rng()-.5)*.7));
        dummy.rotation.set(rng()*Math.PI,rng()*Math.PI,rng()*Math.PI);
        const s=.7+rng()*.65;dummy.scale.set(s,s,s);dummy.updateMatrix();foliage.push(dummy.matrix.clone());
      }
    }
  }
  instanced(new T.CylinderGeometry(.65,1,1,7),bark,branches,'Slender trunks and branching limbs');
  // Keep every pre-existing tree blocker visibly represented, with a flush (not raised) pit.
  const pits=instanced(new T.PlaneGeometry(2.5,2.2).rotateX(-Math.PI/2),soil,STREET_TREE_SITES.map(({x,z})=>new T.Matrix4().makeTranslation(x,.174,z)),'Flush soil tree pits');
  pits.castShadow=false;
  const leaf=new T.SphereGeometry(.11,4,3);leaf.scale(.58,1.8,.25);
  const leafMesh=instanced(leaf,leaves,foliage,'Discrete olive-green leaves');
  const rng=random(73),shade=new T.Color();
  for(let i=0;i<leafMesh.count;i++){shade.setHSL(.20+rng()*.045,.23+rng()*.15,.25+rng()*.18);leafMesh.setColorAt(i,shade);}
  // Folded tapering leaf strips: a pointed rosette silhouette without opaque spheres.
  const positions:number[]=[];
  const v=(p:T.Vector3)=>positions.push(p.x,p.y,p.z);
  for(let i=0;i<35;i++){
    const angle=i*2.39996,reach=.48+rng()*.23,height=.55+rng()*.66,width=.025+rng()*.025;
    const point=(t:number,side:number)=>{
      const r=.03+reach*t,fold=Math.sin(Math.PI*t)*width*side;
      return new T.Vector3(Math.cos(angle)*r-Math.sin(angle)*fold,.13+height*Math.pow(t,.6)-.18*t*t+Math.abs(side)*.012,Math.sin(angle)*r+Math.cos(angle)*fold);
    };
    for(let j=0;j<6;j++)for(const side of [-1,1]){
      const a=point(j/6,0),b=point(j/6,side),c=point((j+1)/6,side),d=point((j+1)/6,0);
      v(a);v(b);v(c);v(a);v(c);v(d);
    }
  }
  const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute(positions,3));blade.computeVertexNormals();
  plant.side=T.DoubleSide;
  const matrices=ROSETTE_SITES.map(({x,z},i)=>new T.Matrix4().makeRotationY(i*.85).setPosition(x,.165,z));
  instanced(blade,plant,matrices,'Original low sword-leaf rosettes',fallback);

  function collectSource(){
    source?.traverse(o=>{if(!(o instanceof T.Mesh))return;generatedGeometry.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){generatedMaterials.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)generatedTextures.add(value);}
    });
  }
  function releaseSource(){
    if(sourceReleased||!source)return;sourceReleased=true;collectSource();
    generatedInstances.forEach(i=>{i.removeFromParent();i.dispose();});generatedGeometry.forEach(g=>g.dispose());generatedMaterials.forEach(m=>m.dispose());
    const images=new Set<{close?:()=>void}>();generatedTextures.forEach(t=>{if(t.image)images.add(t.image);t.dispose();});images.forEach(image=>image.close?.());
  }
  const load:Load=options.load??(async url=>{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');return new GLTFLoader().loadAsync(url);});
  const ready=options.rosetteUrl?Promise.resolve().then(()=>load(options.rosetteUrl!)).then(gltf=>{
    source=gltf.scene;collectSource();if(disposed){releaseSource();return 'disposed' as const;}
    source.updateMatrixWorld(true);const fit=fitRosette(new T.Box3().setFromObject(source));
    const meshes:T.Mesh[]=[];source.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o);});
    if(meshes.length===0||meshes.length>16)throw new Error('Unsupported plant mesh count');
    for(const m of generatedMaterials){if(!(m instanceof T.MeshStandardMaterial||m instanceof T.MeshBasicMaterial))throw new Error('Unsupported plant material');options.onMaterial?.(m);}
    for(const mesh of meshes){
      const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);generatedGeometry.add(g);
      const instance=new T.InstancedMesh(g,mesh.material,ROSETTE_SITES.length);
      ROSETTE_SITES.forEach(({x,z},i)=>instance.setMatrixAt(i,new T.Matrix4().makeTranslation(x,.165,z).multiply(new T.Matrix4().makeRotationY(i*.85)).multiply(fit)));
      instance.name='fal original reusable rosette';instance.castShadow=true;instance.receiveShadow=true;instance.computeBoundingBox();instance.computeBoundingSphere();generatedInstances.push(instance);
    }
    generatedInstances.forEach(i=>root.add(i));fallback.visible=false;
    return 'loaded' as const;
  }).catch(()=>{releaseSource();return disposed?'disposed' as const:'fallback' as const;}):Promise.resolve('fallback' as const);

  return {root,ready,dispose(){if(disposed)return;disposed=true;root.removeFromParent();releaseSource();root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});geometry.forEach(g=>g.dispose());material.forEach(m=>m.dispose());root.clear();}};
}
