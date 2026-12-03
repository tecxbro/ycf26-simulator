import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import {Dialog} from './dialog';
import {CompanySearch} from './CompanySearch';
import {createGameAudio} from './game-audio';
import {WayfindingGuide} from './WayfindingGuide';
import {PhotoBooth} from './photo-booth';
import {PHOTO_BOOTH_ENABLED} from './featureFlags';
import {NeighborhoodMap,NeighborhoodMapToggle} from './neighborhood/NeighborhoodMap';
import {companies as samples} from './data';
import {renderFounderPortrait} from './FounderPortrait';
import {createWorld,type WorldApi,type WorldState} from './world';
import {companyBooths,exhibitionCompanies,searchExhibition,sourceFounderCount,sourceFounderCompanyCount} from './exhibition-data';
import {companyIdFromLocation} from './company-deep-links';
import {companyApproachAfterTransition,companyIdForInteraction as indexedCompanyIdForInteraction,companyIdForVenue,consumeCompanyAutoOpenSuppression,shouldAutoOpenCompany} from './company-approach';
import type {NormalizedExhibitionRecord} from './exhibition-module/layout';
import {VENUE_LABELS,type InteriorVenueId,type VenueTransition} from './venue-navigation';
import {yc580DoorPrompt} from './yc580-entry';
import {YC580_HOTSPOTS,resolveYC580Action,type YC580ActionResult} from './venues/yc580';
import {STREET_FOOD_STANDS,resolveStreetFoodAction,type StreetFoodActionResult} from './streetFoodActions';
import {createPresenceClient,presenceEndpointForProtocol} from './presence-client';
import {isPresenceVenue,type PresenceVenue} from './presence-contract';

const presenceEndpoint=(import.meta as ImportMeta & {env?:{VITE_PRESENCE_ENDPOINT?:string}}).env?.VITE_PRESENCE_ENDPOINT;

type Panel='map'|'directory'|'photo-booth'|'guide'|null;
type VenueActionResult=YC580ActionResult|StreetFoodActionResult;
const people=new Map(samples.flatMap(company=>company.founders.map(founder=>[founder.id,{company,founder}] as const)));
const boothFounderCompanies=new Map<string,string>([...companyBooths.values()].flatMap(booth=>booth.record.founders.flatMap(founder=>{
  const founderId=typeof founder.id==='string'?founder.id:typeof founder.sourceFounderKey==='string'?founder.sourceFounderKey:undefined;
  return founderId?[[founderId,booth.companyId] as const]:[];
})));
function companyIdForInteraction(id:string|null){
  if(!id)return null;
  if(id.startsWith('company:')){const companyId=id.slice('company:'.length);return companyBooths.has(companyId)?companyId:null;}
  return boothFounderCompanies.get(id)??people.get(id)?.company.id??null;
}
const venueLabel=(id:string)=>VENUE_LABELS[id as InteriorVenueId]??id;
function httpsUrl(value?:string){try{return value&&new URL(value).protocol==='https:'?value:undefined;}catch{return undefined;}}
function companyActionUrl(value?:string){try{if(!value)return undefined;const protocol=new URL(value).protocol;return protocol==='https:'||protocol==='sms:'?value:undefined;}catch{return undefined;}}
function companyActionTarget(value:string){return value.startsWith('sms:')?undefined:'_blank';}
function Modal({title,close,children,wide=false,mapAction,headerAction}:{title:string;close:()=>void;children:ReactNode;wide?:boolean;mapAction?:()=>void;headerAction?:ReactNode}){
  return <div className="scrim" onPointerDown={event=>{if(event.target===event.currentTarget)close();}}>
    <Dialog className={`modal ${wide?'wide':''}`} label={title} close={close}>
      <div className="modal-head">
        <span className="eyebrow">{title}</span>
        {headerAction??(mapAction&&<NeighborhoodMapToggle onExpand={mapAction} inPanel/>)}
        <button className="icon-button" type="button" data-initial-focus={headerAction?true:undefined} onClick={close} aria-label="Close dialog">×</button>
      </div>
      {children}
    </Dialog>
  </div>;
}
function CompanyOverview({company}:{company:NormalizedExhibitionRecord}){
  const profile=httpsUrl(company.ycProfileUrl);
  return <div className="company-overview">
    <p>{company.summary}</p>
    {profile&&<a href={profile} target="_blank" rel="noopener noreferrer">YC profile</a>}
  </div>;
}
function CompanyActions({company}:{company:NormalizedExhibitionRecord}){
  const investUrl=companyActionUrl(company.investUrl),jobUrl=companyActionUrl(company.jobsUrl),companyWebsite=httpsUrl(company.websiteUrl),website=companyWebsite??httpsUrl(company.ycProfileUrl);
  return <div className="company-actions" aria-label={`${company.name} actions`}>
    {investUrl?<a data-company-action="invest" href={investUrl} target={companyActionTarget(investUrl)} rel="noopener noreferrer">I want to invest</a>:<button type="button" data-company-action="invest" disabled>I want to invest</button>}
    {jobUrl?<a data-company-action="job" href={jobUrl} target={companyActionTarget(jobUrl)} rel="noopener noreferrer">I want a job</a>:<button type="button" data-company-action="job" disabled>I want a job</button>}
    {website?<a data-company-action="website" href={website} target="_blank" rel="noopener noreferrer" title={companyWebsite?'Open company website':'Open official YC company profile'}>Website</a>:<button type="button" data-company-action="website" disabled>Website</button>}
  </div>;
}
function VenueAction({result,onStreetFood}:{result:VenueActionResult;onStreetFood:(id?:string)=>void}){
  switch(result.kind){
    case 'partner-profile':return <>
      <h2>{result.profile.name}</h2><p className="person-role">{result.profile.role}</p>
      {result.profile.id==='tom-blomfield'&&<section aria-label="Practice conversation">
        <h3>Practice conversation</h3>
        <details><summary>What is Devin Dash?</summary><p>Devin Dash is the counter here in the cafeteria where you can learn about Devin, an AI software engineer that can write, run, and test code.</p></details>
        <details><summary>How do I try Devin Dash?</summary><p>Walk up to the Devin Dash counter in this room to open its information panel. The panel links to Devin if you want to explore further.</p></details>
      </section>}
      <a href={result.profile.source} target="_blank" rel="noopener noreferrer">View official YC profile</a>
    </>;
    case 'external-link':return <><h2>{result.label}</h2><a href={result.url} target="_blank" rel="noopener noreferrer">Open simulator</a></>;
    case 'devin-info':return <><h2>Meet Devin</h2><p className="about-text">Devin is an autonomous software engineer that can write, run, and test code.</p><p className="about-text">This counter is informational only. It does not place orders or collect personal details.</p><a href={result.url} target="_blank" rel="noopener noreferrer">Explore Devin ↗</a></>;
    case 'street-food-menu':return <><h2>Devin Dash</h2><p className="about-text">Choose a snack.</p><div className="preview-actions">{result.options.map(o=><button key={o.id} onClick={()=>onStreetFood(o.id)}>{o.label}</button>)}</div></>;
    case 'street-food-selection':return <><h2>Your tray</h2><p className="about-text" role="status">{result.message}</p><button className="primary" onClick={()=>onStreetFood()}>Choose another item</button></>;
    default:return <><h2>Unavailable</h2><p>This interaction is unavailable.</p></>;
  }
}

export function App({makeWorld=createWorld,embedded=false}:{makeWorld?:typeof createWorld;embedded?:boolean}){
  const soundPreferenceKey=embedded?'ycf26-embed-sound-muted':'ycf26-sound-muted';
  const directoryReturn=useRef<string|null>(null),host=useRef<HTMLDivElement>(null),api=useRef<WorldApi|null>(null),presence=useRef<ReturnType<typeof createPresenceClient>|null>(null);
  const audio=useRef<ReturnType<typeof createGameAudio>|null>(null);
  const [muted,setMuted]=useState(()=>{
    try{
      const saved=localStorage.getItem(soundPreferenceKey);
      return saved===null?embedded:saved==='true';
    }catch{return embedded;}
  });
  const [panel,setPanel]=useState<Panel>(null),[webgl,setWebgl]=useState(true),[query,setQuery]=useState(''),[facadeError,setFacadeError]=useState<string|null>(null);
  const [companyProfile,setCompanyProfile]=useState<NormalizedExhibitionRecord|null>(null),[venueAction,setVenueAction]=useState<VenueActionResult|null>(null);
  const [state,setState]=useState<WorldState>({place:'street',x:14,z:-7,nearby:null,fps:0,arriving:true,heading:0});
  const [worldReady,setWorldReady]=useState(false),[routeRequest,setRouteRequest]=useState(()=>{const companyId=typeof window==='undefined'?null:companyIdFromLocation(window.location,companyBooths);return {companyId,pending:companyId!==null};});
  const worldArrivalActive=useRef(state.arriving),lastReportedPlace=useRef<string>('street');
  const lastApproachedCompanyId=useRef<string|null>(null);
  const openedDevinDash=useRef(false);
  const suppressNextCompanyAutoOpen=useRef(false);
  const reportWorldState=useCallback((next:WorldState)=>{
    const venueId:PresenceVenue|undefined=next.place==='hall'?'iron-works':isPresenceVenue(next.place)?next.place:undefined;
    if(venueId)presence.current?.update({venueId,x:next.x,z:next.z,heading:next.heading??0});
    const nextPlace=next.place==='hall'?'iron-works':next.place;
    const nearbyCompanyId=indexedCompanyIdForInteraction(next.nearby,companyBooths);
    const appState=nearbyCompanyId&&companyBooths.get(nearbyCompanyId)?.venueId!==nextPlace?{...next,nearby:null,nearbyVenueId:undefined}:next;
    if(lastReportedPlace.current!==nextPlace){lastReportedPlace.current=nextPlace;const reset=companyApproachAfterTransition();lastApproachedCompanyId.current=reset.lastApproachedCompanyId;suppressNextCompanyAutoOpen.current=reset.suppressNextCompanyAutoOpen;}
    if(suppressNextCompanyAutoOpen.current){const nextRefs=consumeCompanyAutoOpenSuppression({lastApproachedCompanyId:lastApproachedCompanyId.current,suppressNextCompanyAutoOpen:true},appState.nearby,nextPlace,companyBooths);lastApproachedCompanyId.current=nextRefs.lastApproachedCompanyId;suppressNextCompanyAutoOpen.current=nextRefs.suppressNextCompanyAutoOpen;}
    const arrivalReady=worldArrivalActive.current&&!appState.arriving;
    worldArrivalActive.current=appState.arriving;
    if(arrivalReady){audio.current?.play('arrival');flushSync(()=>setState(appState));}else setState(appState);
  },[]);
  const modalOpen=!!panel||!!companyProfile||!!venueAction;
  const previousModalOpen=useRef(modalOpen);
  useEffect(()=>{
    const gameAudio=createGameAudio(muted);
    audio.current=gameAudio;
    window.addEventListener('pointerdown',gameAudio.unlock,true);
    window.addEventListener('keydown',gameAudio.unlock,true);
    document.addEventListener('visibilitychange',gameAudio.visibilityChanged);
    return ()=>{
      window.removeEventListener('pointerdown',gameAudio.unlock,true);
      window.removeEventListener('keydown',gameAudio.unlock,true);
      document.removeEventListener('visibilitychange',gameAudio.visibilityChanged);
      audio.current=null;
      gameAudio.dispose();
    };
  },[]);
  useEffect(()=>{
    if(previousModalOpen.current!==modalOpen)audio.current?.play(modalOpen?'open':'close');
    previousModalOpen.current=modalOpen;
  },[modalOpen]);
  const close=useCallback(()=>{setPanel(null);setCompanyProfile(null);setVenueAction(null);},[]),openPhotoBooth=useCallback(()=>setPanel('photo-booth'),[]);
  const openMap=useCallback(()=>{directoryReturn.current=null;setCompanyProfile(null);setVenueAction(null);setPanel('map');},[]);
  function selectPerson(id:string){
    setCompanyProfile(null);setVenueAction(null);
    if(id.startsWith('yc580:')){setVenueAction(resolveYC580Action(id.slice(6)));return;}
    if(id.startsWith('street-food:')){setVenueAction(resolveStreetFoodAction(id));return;}
    const companyId=id.startsWith('company-cover:')?id.slice('company-cover:'.length):companyIdForInteraction(id);
    if(companyId)setCompanyProfile(companyBooths.get(companyId)?.record??null);
  }
  const onVenueTransition=useCallback((event:VenueTransition)=>{
    audio.current?.play('travel');
    const reset=companyApproachAfterTransition();
    lastReportedPlace.current=event.venueId;lastApproachedCompanyId.current=reset.lastApproachedCompanyId;suppressNextCompanyAutoOpen.current=reset.suppressNextCompanyAutoOpen;worldArrivalActive.current=false;
    setCompanyProfile(null);setVenueAction(null);
    setState(current=>({...current,place:event.venueId,x:event.spawn.x,z:event.spawn.z,floorY:undefined,nearby:null,nearbyVenueId:undefined,arriving:false}));
  },[]);
  useEffect(()=>{
    const place=state.place==='hall'?'iron-works':state.place;
    const companyId=companyIdForVenue(state.nearby,place,companyBooths);
    const previous=lastApproachedCompanyId.current;
    if(companyId===previous)return;
    lastApproachedCompanyId.current=companyId;
    if(shouldAutoOpenCompany(companyId,previous,state.arriving,modalOpen,suppressNextCompanyAutoOpen.current))selectPerson(`company:${companyId}`);
  },[modalOpen,state.arriving,state.nearby,state.place]);
  useEffect(()=>{
    if(state.place!=='yc-560'||state.nearby!=='yc580:devin-dash'){
      openedDevinDash.current=false;
      return;
    }
    if(openedDevinDash.current||state.arriving||modalOpen)return;
    openedDevinDash.current=true;
    setVenueAction(resolveYC580Action('devin-dash'));
  },[modalOpen,state.arriving,state.nearby,state.place]);
  useEffect(()=>{
    const endpoint=window.origin==='null'?undefined:presenceEndpointForProtocol(presenceEndpoint,window.location.protocol);
    if(!endpoint)return;
    const client=createPresenceClient({endpoint,onPlayers:players=>api.current?.setRemotePlayers?.(players)});
    presence.current=client;
    return()=>{presence.current=null;client.stop();};
  },[]);
  useEffect(()=>{
    const onPopState=()=>{
      directoryReturn.current=null;setPanel(null);setCompanyProfile(null);setVenueAction(null);
      setRouteRequest({companyId:companyIdFromLocation(window.location,companyBooths),pending:true});
    };
    window.addEventListener('popstate',onPopState);
    return()=>window.removeEventListener('popstate',onPopState);
  },[]);
  useEffect(()=>{try{api.current=makeWorld(host.current!,reportWorldState,selectPerson,openPhotoBooth,onVenueTransition,message=>setFacadeError(message),()=>audio.current?.play('step'));setWorldReady(true);}catch(e){console.warn('3D unavailable; the accessible directory remains available.',e);setWebgl(false);}return()=>api.current?.destroy();},[]);
  useEffect(()=>{
    if(!worldReady||state.arriving||!routeRequest.pending)return;
    lastApproachedCompanyId.current=null;suppressNextCompanyAutoOpen.current=routeRequest.companyId!==null;
    if(!api.current?.goToCompany(routeRequest.companyId)){suppressNextCompanyAutoOpen.current=false;return;}
    audio.current?.play('travel');
    host.current?.querySelector('canvas')?.focus();
    setRouteRequest(current=>current===routeRequest?{...current,pending:false}:current);
  },[routeRequest,state.arriving,worldReady]);
  useLayoutEffect(()=>{if(!state.arriving)api.current?.acknowledgeArrival();},[state.arriving]);
  useEffect(()=>{
    api.current?.pause(modalOpen);if(!modalOpen)host.current?.querySelector('canvas')?.focus();
    if(panel==='directory'&&directoryReturn.current){const token=directoryReturn.current;Array.from(document.querySelectorAll<HTMLElement>('[data-founder-id],[data-company-id]')).find(e=>e.dataset.founderId===token||`company:${e.dataset.companyId}`===token)?.focus();directoryReturn.current=null;}
  },[panel,companyProfile,venueAction]);
  const place=state.place==='hall'?'iron-works':state.place;
  const nearbyCompanyId=companyIdForInteraction(state.nearby),nearbyBooth=nearbyCompanyId?companyBooths.get(nearbyCompanyId):undefined;
  const nearbyFounderNames=nearbyBooth?.record.founders.flatMap(founder=>typeof founder.name==='string'&&founder.name.trim()?[founder.name.trim()]:[])??[];
  const nearbyAction=place==='yc-560'?YC580_HOTSPOTS.find(h=>`yc580:${h.actionId}`===state.nearby):undefined;
  const nearbyPartnerSimulator=nearbyAction?.actionId==='interview-simulator';
  const nearbyStreetFood=place==='street'&&state.nearby?.startsWith('street-food:')?STREET_FOOD_STANDS.find(stand=>stand.actionId===state.nearby):undefined;
  const nearbyPhotoBooth=PHOTO_BOOTH_ENABLED&&place==='street'&&state.nearby==='photo-booth';
  const matching=searchExhibition(query),ironWorksCount=[...companyBooths.values()].filter(b=>b.venueId==='iron-works').length;
  function jumpToBooth(companyId:string){
    const booth=companyBooths.get(companyId);
    if(!booth)return;
    directoryReturn.current=null;
    setPanel(null);
    setVenueAction(null);
    setCompanyProfile(webgl?null:booth.record);
    if(webgl){
      setState(current=>({...current,nearby:null,nearbyVenueId:undefined}));
      setRouteRequest({companyId,pending:true});
    }
  }
  function toggleSound(){
    const next=!muted;
    audio.current?.setMuted(next);
    setMuted(next);
    try{localStorage.setItem(soundPreferenceKey,String(next));}catch{}
  }
  function closeCompany(){setCompanyProfile(null);if(directoryReturn.current)setPanel('directory');}
  function founderButton(founder:Readonly<Record<string,unknown>>,i:number){
    const founderId=typeof founder.id==='string'?founder.id:typeof founder.sourceFounderKey==='string'?founder.sourceFounderKey:undefined;
    const companyId=founderId?companyIdForInteraction(founderId):null;
    const name=typeof founder.name==='string'?founder.name:'Founder details unavailable';
    return companyId&&founderId?<button key={founderId} data-founder-id={founderId} onClick={()=>{directoryReturn.current=`company:${companyId}`;setPanel(null);selectPerson(`company:${companyId}`);}}>{name} ↗</button>:<span key={i}>{name}</span>;
  }
  function companyFounderTile(founder:Readonly<Record<string,unknown>>,i:number){
    const rawFounderId=typeof founder.id==='string'?founder.id:typeof founder.sourceFounderKey==='string'?founder.sourceFounderKey:undefined;
    const person=rawFounderId?people.get(rawFounderId):undefined;
    const name=typeof founder.name==='string'&&founder.name.trim()?founder.name.trim():person?.founder.name??'Founder details unavailable';
    const portrait=person?renderFounderPortrait(person.founder,person.company):renderFounderPortrait({founderId:rawFounderId,founderName:name},{id:companyProfile?.id});
    return <div className="company-founder-tile" key={rawFounderId??`${name}-${i}`}>{portrait}<span className="company-founder-name">{name}</span></div>;
  }
  const actionLabel=nearbyPhotoBooth?'Enter photo booth':nearbyStreetFood?.label??nearbyAction?.label??(nearbyBooth?`Open ${nearbyBooth.record.name} startup, founders, and actions`:state.nearby==='street-desk'?'Join or leave the fictional TBPN desk':place==='street'?'Explore the neighborhood':'Step inside the orange circle to view the startup and founders');
  const doorwayCue=yc580DoorPrompt(place,state.nearby,state.nearbyVenueId);

  return <main className={embedded?'game-embed':undefined} onClickCapture={event=>{
    const control=(event.target as Element).closest?.('button,a[href],summary');
    if(control&&!control.classList.contains('sound-toggle'))audio.current?.play('action');
  }}><div className="scene-ui" inert={modalOpen}>
    <div ref={host} className="world" aria-hidden={!webgl}/>
    {facadeError&&<div role="alert" style={{position:'absolute',left:12,bottom:12,zIndex:20,maxWidth:440,padding:'10px 12px',background:'#662f27',color:'#fff',border:'1px solid #f0a38d',borderRadius:5,fontSize:12}}>White 580 facade or address plaque could not be placed. Refresh the simulator; if the problem persists, report this build. ({facadeError})</div>}
    {!webgl&&<div className="fallback"><span className="hero-icon">Y</span><h1>Explore the directory.</h1><p>3D isn’t available in this browser. Company records, founders, and actions are still available.</p><button className="primary" onClick={()=>setPanel('directory')}>Explore the directory ↗</button>{PHOTO_BOOTH_ENABLED&&<button className="primary photo-fallback-action" onClick={openPhotoBooth}>Make a YC Demo Day print ↗</button>}</div>}
    {webgl&&<>
      {!modalOpen&&<>
        <div className="game-tools">
          <CompanySearch onChoose={jumpToBooth}/>
          <button className="sound-toggle" type="button" aria-label="Game sound" aria-pressed={!muted} title={muted?'Turn sound on':'Mute sound'} onClick={toggleSound}>
            <span aria-hidden="true">{muted?'🔇':'🔊'}</span>
          </button>
        </div>
        <NeighborhoodMap {...state} collapsed={!!state.nearby} onExpand={openMap}/>
      </>}
      {nearbyBooth&&<div className="nearby company-nearby" data-company-id={nearbyBooth.companyId}><button className="nearby-compact" onClick={()=>selectPerson(`company:${nearbyBooth.companyId}`)} aria-label={`Open ${nearbyBooth.record.name} company and founders`}><span>{nearbyBooth.record.name}</span><span>Company & founders ↗</span></button><span className="eyebrow"><span className="booth-approach-cue" aria-hidden="true"/> {venueLabel(nearbyBooth.venueId)} / COMPANY BOOTH</span><strong>{nearbyBooth.record.name}</strong><p className="nearby-summary">{nearbyFounderNames.length?`Founders: ${nearbyFounderNames.join(' · ')}`:'Founder details unavailable in this build.'}</p><div><button onClick={()=>selectPerson(`company:${nearbyBooth.companyId}`)}>View company, founders & actions ↗</button></div></div>}
      {(nearbyAction||nearbyStreetFood)&&<div className={nearbyAction?.actionId==='devin-dash'?'nearby nearby-devin-dash':'nearby'}><button className="nearby-compact" onClick={()=>state.nearby&&selectPerson(state.nearby)}><span>{nearbyStreetFood?.name??venueLabel(place)}</span><span>{nearbyStreetFood?.label??nearbyAction?.label}</span></button><span className="eyebrow">{venueLabel(place)}</span><strong>{nearbyStreetFood?.label??nearbyAction?.label}</strong><div><button onClick={()=>state.nearby&&selectPerson(state.nearby)}>{nearbyStreetFood?'Open Devin Dash':nearbyPartnerSimulator?'Open simulator':'Open interaction'}{nearbyStreetFood?'':' ↗'}</button></div></div>}
      {nearbyPhotoBooth&&<div className="nearby photo-booth-nearby" aria-label="Photo booth nearby"><button className="nearby-compact" aria-label="Enter the YC Demo Day retro photo booth" onClick={openPhotoBooth}><span>Retro photo booth</span><span>Step inside ↗</span></button><span className="eyebrow">INSTANT PORTRAIT / F26</span><strong>Retro photo booth</strong><p>Make a YC Demo Day keepsake on this device.</p><div><button onClick={openPhotoBooth}>Step inside <span>↗</span></button></div><small>Camera stays off until you opt in</small></div>}
      {doorwayCue&&<button type="button" className="yc580-door-cue" onClick={()=>api.current?.interact()}>{doorwayCue}</button>}
      {!state.arriving&&<div className="touch-controls"><div className="joystick" role="group" aria-label="Touch movement joystick" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();api.current?.input(Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/38)),Math.max(-1,Math.min(1,(e.clientY-r.top-r.height/2)/38)));}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect();api.current?.input(Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/38)),Math.max(-1,Math.min(1,(e.clientY-r.top-r.height/2)/38)));}} onPointerUp={()=>api.current?.input(0,0)} onPointerCancel={()=>api.current?.input(0,0)} onLostPointerCapture={()=>api.current?.input(0,0)}><span>↑<br/>← <b>●</b> →<br/>↓</span></div>{!doorwayCue&&<button className="touch-action" onClick={()=>api.current?.interact()} aria-label={actionLabel}>↗</button>}</div>}
    </>}
    {embedded&&<a className="open-full-game" href="/" target="_blank" rel="noopener noreferrer">Open full game</a>}
    {state.arriving&&webgl&&<div className="arrival-status" role="status" aria-live="polite">Arriving on Dogpatch street…</div>}
    </div>

    {panel==='map'&&<Modal title="NEIGHBORHOOD MAP" close={close} headerAction={<CompanySearch onChoose={jumpToBooth}/>} wide><div className="map-guide-entry"><div><h2>Need directions?</h2><p className="muted">Ask the in-game guide about venues, routes, or controls.</p></div><button type="button" className="primary" onClick={()=>setPanel('guide')}>Ask the guide <span aria-hidden="true">↗</span></button></div><NeighborhoodMap {...state} expanded/></Modal>}
    {panel==='guide'&&<Modal title="SIMULATED GUIDE / LOCAL ANSWERS" close={close} mapAction={openMap}><WayfindingGuide place={place}/></Modal>}
    {PHOTO_BOOTH_ENABLED&&panel==='photo-booth'&&<Modal title="YC DEMO DAY / RETRO PHOTO BOOTH" mapAction={openMap} close={close} wide><PhotoBooth/></Modal>}
    {panel==='directory'&&<Modal title="THE EXHIBITION / COMPANY DIRECTORY" mapAction={openMap} close={close} wide><h2>Company directory.</h2><p className="muted">{exhibitionCompanies.length} companies · 40 at 580 · 40 at 560 · {ironWorksCount} at Iron Works.<br/>{sourceFounderCount} source-listed founders across {sourceFounderCompanyCount} companies. Missing records stay unavailable.</p><label className="search"><span>⌕</span><input placeholder="Search companies or founders…" aria-label="Search companies or founders" value={query} onChange={e=>setQuery(e.target.value)}/><span>{matching.length}</span></label><div className="directory-list">{matching.map(c=>{const b=companyBooths.get(c.id)!;return <article className="company-row" key={c.id}><span className="table-number">{b.table}</span><div className="company-info"><h3>{c.name}</h3><small>{venueLabel(c.venueId)}</small><p>{c.summary}</p><small>{c.summaryLabel}</small><div className="founder-links">{c.founders.map(founderButton)}</div><button data-company-id={c.id} onClick={()=>{directoryReturn.current=`company:${c.id}`;setPanel(null);selectPerson(`company:${c.id}`);}}>View company ↗</button></div></article>;})}</div>{matching.length===0&&<p className="empty">No matches. Try a company or a source-listed founder’s name.</p>}<p className="directory-note">Private supplied roster, not a live YC directory. Generic neutral figures, not likenesses. Venue and table assignments are fictional.</p></Modal>}
    {companyProfile&&<Modal title="COMPANY BOOTH" headerAction={<CompanySearch onChoose={jumpToBooth}/>} close={closeCompany}><h2>{companyProfile.name}</h2><CompanyOverview company={companyProfile}/><h3>Founders</h3>{companyProfile.founders.length?<div className="company-founder-grid">{companyProfile.founders.map(companyFounderTile)}</div>:<p className="muted">Founder details unavailable in this build.</p>}<CompanyActions company={companyProfile}/></Modal>}
    {venueAction&&<Modal title={venueAction.kind==='external-link'?'YC PARTNER SIMULATOR':venueAction.kind==='devin-info'?`${venueLabel(place)} / DEVIN DASH`:venueAction.kind==='street-food-menu'||venueAction.kind==='street-food-selection'?`${venueAction.standName} / DEVIN DASH`:venueLabel(place)} mapAction={openMap} close={()=>setVenueAction(null)}><VenueAction result={venueAction} onStreetFood={id=>{if(venueAction.kind==='street-food-menu'||venueAction.kind==='street-food-selection')setVenueAction(resolveStreetFoodAction(venueAction.standId,id));}}/></Modal>}
  </main>;
}
