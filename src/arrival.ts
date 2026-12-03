import * as T from 'three';

// Original low-poly hand. All five digits, knuckles, nails and a shirt cuff are geometry.
export function createArrivalHand(){
  const group=new T.Group(),digits:T.Group[]=[];
  const skin=new T.MeshStandardMaterial({color:'#dfa77c',roughness:.9}),nail=new T.MeshStandardMaterial({color:'#efd2ad',roughness:.95}),cuff=new T.MeshStandardMaterial({color:'#eee8d1',roughness:1});
  function box(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,material:T.Material){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh;}
  box(group,0,0,0,2.6,.7,2.1,skin);box(group,0,2.7,-.65,1.9,5.1,1.4,skin);box(group,0,4.8,-.65,2.12,1,1.65,cuff);
  for(let i=0;i<4;i++){
    const finger=new T.Group();finger.position.set(-.96+i*.64,-.05,.85);group.add(finger);digits.push(finger);
    const length=[.85,1.05,.98,.72][i];
    box(finger,0,-length/2,.25,.51,length,.6,skin);box(finger,0,-length-.28,.08,.49,.65,.58,skin);box(finger,0,-length-.5,-.24,.47,.36,.64,skin);box(finger,0,-length-.68,-.28,.29,.025,.34,nail);
  }
  const thumb=new T.Group();thumb.position.set(-1.35,-.1,-.35);thumb.rotation.z=-.5;group.add(thumb);digits.push(thumb);
  box(thumb,0,-.4,0,.73,1,.75,skin);box(thumb,.3,-.93,.2,.9,.65,.7,skin);box(thumb,.53,-1.26,.22,.37,.04,.4,nail);
  return {group,release(amount:number){digits.forEach((digit,index)=>{digit.rotation.x=index===4?0:-amount*.7;if(index===4)digit.rotation.z=-.5-amount*.55;});}};
}
