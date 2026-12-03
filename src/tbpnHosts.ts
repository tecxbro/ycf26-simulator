import * as THREE from 'three';
import {TBPN_DESK} from './streetLifeData';

// Host credits are not stored in this public-safe source tree.
export const TBPN_HOSTS = [
  {id:'fictional-desk-host-0',name:'Jordi Hays',anchor:{x:-1.4,y:.4,z:-.25},support:{width:.62,height:.15,depth:.52},nameplate:{x:-2.3,y:1.42,z:1.02,width:.65,height:.2}},
  {id:'fictional-desk-host-1',name:'John Coogan',anchor:{x:1.4,y:.4,z:-.25},support:{width:.62,height:.15,depth:.52},nameplate:{x:2.3,y:1.42,z:1.02,width:.65,height:.2}},
] as const;

export type TBPNHost = (typeof TBPN_HOSTS)[number];
export type TBPNHostAvatar = {
  root:THREE.Object3D;
  update?:(time:number,joined:boolean)=>void;
  dispose?:()=>void;
};
export type TBPNHostAvatarFactory = (host:TBPNHost,index:number)=>TBPNHostAvatar;

export function createTBPNHosts(parent:THREE.Object3D,factory:TBPNHostAvatarFactory){
  const root=new THREE.Group();root.name='tbpn-hosts';root.position.set(TBPN_DESK.x,0,TBPN_DESK.z);root.rotation.y=TBPN_DESK.rotation;parent.add(root);
  const instances:TBPNHostAvatar[]=[];
  let disposed=false;
  try{
    TBPN_HOSTS.forEach((host,index)=>{
      const instance=factory(host,index);
      instance.root.name=host.id;instance.root.position.set(host.anchor.x,host.anchor.y,host.anchor.z);instance.root.rotation.y=0;
      instance.root.userData.tbpnHost={id:host.id,name:host.name};
      root.add(instance.root);instances.push(instance);
    });
  }catch(error){
    instances.forEach(instance=>{instance.dispose?.();instance.root.removeFromParent();});root.removeFromParent();throw error;
  }
  return {
    root,
    update(time:number,joined:boolean){if(!disposed)instances.forEach(instance=>instance.update?.(time,joined));},
    dispose(){if(disposed)return;disposed=true;instances.forEach(instance=>{instance.dispose?.();instance.root.removeFromParent();});root.removeFromParent();},
  };
}
