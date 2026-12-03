import * as T from 'three';
import type {ExhibitionCameraOccluder} from './camera-occlusion';

type Materials = T.Material | T.Material[];
type Cutaway = {original: Materials; faded: Materials};
const eachMaterial = (value: Materials) => Array.isArray(value) ? value : [value];

/** Keep a legal orbit in front of architecture. Very close walls become a
 * temporary cutaway instead of forcing the camera inside the player's head.
 * No movement colliders, camera angles or authored geometry are changed. */
export class CameraBoom {
  private readonly ray = new T.Raycaster();
  private readonly hits: T.Intersection[] = [];
  private readonly direction = new T.Vector3();
  private readonly origin = new T.Vector3();
  private readonly right = new T.Vector3();
  private readonly cache = new Map<T.Mesh, Cutaway>();
  private active = new Set<T.Mesh>();
  private next = new Set<T.Mesh>();
  private occluders: T.Mesh[] = [];
  private panelActive = new Set<ExhibitionCameraOccluder>();
  private panelNext = new Set<ExhibitionCameraOccluder>();
  private readonly panelHit = new T.Vector3();

  setRoot(root: T.Object3D) {
    this.clear();
    root.updateWorldMatrix(true, true);
    root.traverse(object => {
      if (object instanceof T.Mesh && object.userData.cameraOccluder === true) this.occluders.push(object);
    });
  }

  resolve(camera: T.Vector3, focus: T.Vector3, panels: readonly ExhibitionCameraOccluder[] = [], target?: {companyId: string; position: T.Vector3}) {
    this.next.clear();
    const distance = camera.distanceTo(focus);
    if (distance < .01) {
      for(const panel of this.panelActive)panel.setCutaway(false);
      this.panelActive.clear();
      return;
    }
    this.right.set(camera.z-focus.z, 0, focus.x-camera.x).normalize().multiplyScalar(.45);
    let allowed = distance;
    // Sample the full avatar, not just one point through its head.
    for (let sample=0; sample<5; sample++) {
      this.origin.copy(focus);
      if (sample===1) this.origin.y+=.2;
      if (sample===2) this.origin.y-=1.6;
      if (sample===3) this.origin.add(this.right);
      if (sample===4) this.origin.sub(this.right);
      this.direction.subVectors(camera, this.origin);
      const length = this.direction.length();
      if (length < .01) continue;
      this.ray.set(this.origin, this.direction.divideScalar(length));
      this.ray.near=.01; this.ray.far=length;
      this.hits.length=0;
      this.ray.intersectObjects(this.occluders, false, this.hits);
      for (const hit of this.hits) {
        const clearance = distance*hit.distance/length-.4;
        if (clearance < 3.4) this.next.add(hit.object as T.Mesh);
        else allowed=Math.min(allowed, clearance);
      }
    }
    for (const mesh of this.active) if (!this.next.has(mesh)) mesh.material=this.cache.get(mesh)!.original;
    for (const mesh of this.next) {
      let value=this.cache.get(mesh);
      if (!value) {
        const fade=(material:T.Material)=>{
          const copy=material.clone();
          copy.transparent=true; copy.opacity=.12; copy.depthWrite=false; copy.needsUpdate=true;
          return copy;
        };
        value={original:mesh.material, faded:Array.isArray(mesh.material)?mesh.material.map(fade):fade(mesh.material)};
        this.cache.set(mesh,value);
      }
      mesh.material=value.faded;
    }
    const previous=this.active; this.active=this.next; this.next=previous;
    if (allowed < distance) camera.sub(focus).setLength(allowed).add(focus);
    this.resolvePanels(camera,focus,panels,target);
  }

  /** Panels are individual assemblies, not a material fade on an InstancedMesh.
   * Test the final camera after architectural shortening, using authored bounds
   * so a hidden instance cannot flicker in/out of the ray on alternate frames. */
  private resolvePanels(camera: T.Vector3, focus: T.Vector3, panels: readonly ExhibitionCameraOccluder[], target?: {companyId: string; position: T.Vector3}) {
    this.panelNext.clear();
    for (let sample=0; sample<(target?10:5); sample++) {
      const watchingTarget=sample>=5,index=sample%5;
      this.origin.copy(watchingTarget?target!.position:focus);
      if(index===1)this.origin.y+=watchingTarget ? .35 : .2;
      if(index===2)this.origin.y-=watchingTarget ? .35 : 1.6;
      if(index===3){if(watchingTarget)this.origin.x+=.5;else this.origin.add(this.right);}
      if(index===4){if(watchingTarget)this.origin.x-=.5;else this.origin.sub(this.right);}
      this.direction.subVectors(camera,this.origin);
      const length=this.direction.length();if(length<.01)continue;
      this.ray.set(this.origin,this.direction.divideScalar(length));
      for(const panel of panels){
        // The selected poster is a target, never its own obstruction.
        if(target&&panel.companyId===target.companyId)continue;
        if(this.panelNext.has(panel))continue;
        for(const bounds of panel.bounds){
          const hit=this.ray.ray.intersectBox(bounds,this.panelHit);
          if(hit&&hit.distanceToSquared(this.origin)<length*length-.01){this.panelNext.add(panel);break;}
        }
      }
    }
    for(const panel of this.panelActive)if(!this.panelNext.has(panel))panel.setCutaway(false);
    for(const panel of this.panelNext)if(!this.panelActive.has(panel))panel.setCutaway(true);
    const previous=this.panelActive;this.panelActive=this.panelNext;this.panelNext=previous;
  }

  clear() {
    for(const panel of this.panelActive)panel.setCutaway(false);
    this.panelActive.clear();this.panelNext.clear();
    for (const [mesh,value] of this.cache) {
      mesh.material=value.original;
      eachMaterial(value.faded).forEach(material=>material.dispose());
    }
    this.cache.clear(); this.active.clear(); this.next.clear(); this.occluders.length=0; this.hits.length=0;
  }
}
