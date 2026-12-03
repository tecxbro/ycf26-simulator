import {RUNTIME_VENUES} from '../runtime-venues';
import type {InteriorVenueId} from '../venue-navigation';

export type Point={x:number;y:number};
export type Rect=Point&{width:number;height:number};
export type AreaPlace='street'|'hall'|InteriorVenueId;
export type AreaMapLayout={
  view:Rect;
  street:{minX:number;maxX:number;minZ:number;maxZ:number};
  buildings:readonly {id:InteriorVenueId;label:string;detail:string;rect:Rect;interiorRotation:0|180}[];
};

// Original game-area diagram, not geographic data or a real-world floor plan.
// Central owns this registration when it changes the exterior scene.
export const AREA_MAP_LAYOUT:AreaMapLayout={
  view:{x:-60,y:-40,width:120,height:80},
  street:{minX:-54,maxX:54,minZ:-9.4,maxZ:9.3},
  buildings:[
    {id:'yc-580',label:'580',detail:'Industrial',rect:{x:-29,y:-36,width:28,height:24},interiorRotation:0},
    {id:'yc-560',label:'560',detail:'YC',rect:{x:0,y:-36,width:28,height:24},interiorRotation:0},
    {id:'iron-works',label:'Iron Works',detail:'',rect:{x:1,y:12,width:28,height:24},interiorRotation:180},
  ],
};

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const finite=(value:number,fallback=0)=>Number.isFinite(value)?value:fallback;
const fraction=(value:number,min:number,max:number)=>max>min?clamp((finite(value,(min+max)/2)-min)/(max-min),0,1):.5;
export const mapVenue=(place:AreaPlace)=>place==='hall'?'iron-works':place;

export function areaMapPlayer(place:AreaPlace,x:number,z:number,layout=AREA_MAP_LAYOUT):Point{
  const venue=mapVenue(place);
  if(venue==='street')return {
    x:clamp(finite(x),layout.street.minX,layout.street.maxX),
    y:clamp(finite(z),layout.street.minZ,layout.street.maxZ),
  };
  const building=layout.buildings.find(b=>b.id===venue)!;
  const bounds=RUNTIME_VENUES.find(v=>v.id===venue)?.movementBounds;
  const {rect}=building;
  const flip=building.interiorRotation===180;
  const localX=bounds?fraction(x,-bounds.x,bounds.x):.5,localZ=bounds?fraction(z,bounds.minZ,bounds.maxZ):.5;
  // Normalized movement in the fictional game space, without doors or rooms.
  return {
    x:rect.x+4+(rect.width-8)*(flip?1-localX:localX),
    y:rect.y+12+(rect.height-16)*(flip?1-localZ:localZ),
  };
}

// World rotation zero faces +Z (down in the diagram), not the camera heading.
export function areaMapHeading(heading:number,place:AreaPlace='street',layout=AREA_MAP_LAYOUT){
  const rotation=layout.buildings.find(b=>b.id===mapVenue(place))?.interiorRotation??0;
  return ((180-finite(heading)*180/Math.PI+rotation)%360+360)%360;
}
