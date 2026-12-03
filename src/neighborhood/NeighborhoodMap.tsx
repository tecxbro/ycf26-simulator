import {useEffect,useId,useState} from 'react';
import {AREA_MAP_LAYOUT,areaMapHeading,areaMapPlayer,mapVenue,type AreaMapLayout,type AreaPlace} from './areaMap';

type Props={
  place:AreaPlace;x:number;z:number;heading?:number;nearby?:string|null;
  // Accepted for old callers; this diagram does not expose exact entrances.
  streetEntrance?:{x:number;z:number};
  expanded?:boolean;collapsed?:boolean;onExpand?:()=>void;layout?:AreaMapLayout;
};

export function NeighborhoodMapToggle({onExpand,inPanel=false}:{onExpand?:()=>void;inPanel?:boolean}){
  return <button type="button" className={`neighborhood-map-toggle ${inPanel?'neighborhood-map-toggle--panel':''}`} onClick={onExpand} aria-label="Expand neighborhood map" aria-haspopup="dialog"><span aria-hidden="true">⤢</span><span>Map</span></button>;
}

export function NeighborhoodMap({place,x,z,heading=0,nearby=null,expanded=false,collapsed=false,onExpand,layout=AREA_MAP_LAYOUT}:Props){
  const query='(max-width:480px),(max-height:600px)';
  const [small,setSmall]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia(query).matches);
  useEffect(()=>{
    if(typeof window.matchMedia!=='function')return;
    const media=window.matchMedia(query),sync=()=>setSmall(media.matches);
    sync();media.addEventListener?.('change',sync);
    return()=>media.removeEventListener?.('change',sync);
  },[]);
  const titleId=useId(),descriptionId=useId();
  const player=areaMapPlayer(place,x,z,layout),venue=mapVenue(place),{view,street}=layout;
  if(!expanded&&(collapsed||nearby==='door'||small))return <NeighborhoodMapToggle onExpand={onExpand}/>;
  return <section className={`neighborhood-map ${expanded?'neighborhood-map--expanded':''}`} aria-label="Area map">
    {!expanded&&<button type="button" className="neighborhood-map__expand" onClick={onExpand} aria-label="Expand neighborhood map" aria-haspopup="dialog"><span aria-hidden="true">⤢</span></button>}
    <svg viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
      <title id={titleId}>Area map</title>
      <desc id={descriptionId}>Schematic: industrial 580 beside YC 560; Iron Works across 20th Street from 560. {venue==='street'?'Your live position on the street.':`Your live position inside ${layout.buildings.find(b=>b.id===venue)?.label}.`} Interior blocks represent fictional game spaces, not real rooms.</desc>
      <rect x={view.x} y={view.y} width={view.width} height={view.height} rx="3" fill="#f6f3e8"/>
      <rect x={view.x} y={street.minZ-1.4} width={view.width} height={street.maxZ-street.minZ+2.8} fill="#d5d9d2"/>
      <path d={`M ${view.x} 0 H ${view.x+view.width}`} stroke="#f8f7ef" strokeWidth=".6" strokeDasharray="2 3"/>
      <text x={view.x+4} y="1" className="area-map__road">20th Street</text>
      {layout.buildings.map(building=>{
        const {rect}=building,active=venue===building.id;
        return <g key={building.id} data-venue-id={building.id} data-active={active}>
          <rect {...rect} rx="1.8" fill={building.id==='yc-580'?'#fffef7':'#e1e5d9'} stroke={active?'#c8602d':'#b8c3b3'} strokeWidth={active?.8:.45}/>
          <text x={rect.x+rect.width/2} y={rect.y+5} className="area-map__building">{building.label}</text>
          {building.detail&&<text x={rect.x+rect.width/2} y={rect.y+9} className="area-map__detail">{building.detail}</text>}
        </g>;
      })}
      <g className="area-map__player" data-player-x={player.x} data-player-y={player.y} data-player-venue={venue} transform={`translate(${player.x} ${player.y})`}>
        <circle r="3.3" fill="#ed7133" fillOpacity=".18"/>
        <path d="M 0 -4.3 L -1.5 -1.7 L 1.5 -1.7 Z" fill="#c65a26" transform={`rotate(${areaMapHeading(heading,place,layout)})`}/>
        <circle r="1.55" fill="#ed7133" stroke="#fffef7" strokeWidth=".65"/>
      </g>
    </svg>
  </section>;
}
