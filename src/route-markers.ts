import * as T from 'three';

export type RoutePoint = {x:number;z:number};

export class RouteMarkerPool {
  private readonly markers:T.Object3D[]=[];
  private lastStart:RoutePoint|null=null;
  private lastEnd:RoutePoint|null=null;

  constructor(private readonly group:T.Group,private readonly createMarker:()=>T.Object3D){}

  update(start:RoutePoint,end:RoutePoint){
    if(this.lastStart?.x===start.x&&this.lastStart.z===start.z&&this.lastEnd?.x===end.x&&this.lastEnd.z===end.z)return false;

    const dx=end.x-start.x,dz=end.z-start.z,steps=Math.floor(Math.hypot(dx,dz)/1.6),count=Math.max(0,steps-1);
    while(this.markers.length<count){const marker=this.createMarker();this.group.add(marker);this.markers.push(marker);}
    this.markers.forEach((marker,index)=>{
      marker.visible=index<count;
      if(index<count){const t=(index+1)/steps;marker.position.set(start.x+dx*t,.075,start.z+dz*t);}
    });
    this.lastStart={x:start.x,z:start.z};this.lastEnd={x:end.x,z:end.z};
    return true;
  }
}
