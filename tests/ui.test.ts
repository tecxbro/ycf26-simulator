import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {act} from 'react';
import {createElement} from 'react';
import {STREET_ENTRANCES} from '../src/dogpatch-street';
import {companies} from '../src/data';
import {PHOTO_BOOTH_ENABLED} from '../src/featureFlags';
import {companyBooths,exhibitionCompanies} from '../src/exhibition-data';
import {buildCompanyBoothIndex,createExhibitionLayouts} from '../src/exhibition-module/layout';
import {VENUE_LABELS} from '../src/venue-navigation';
import type {WorldApi,WorldState} from '../src/world';
import {ambientMotion} from '../src/motion';
import {acceptsWorldKey,arrivalFrame,crossedVenueEntrance,doorStep,isOrbitDragStarted,orbitAngles,CAMERA_ELEVATION} from '../src/navigation';

const uiTestCompanyId='ui-test-company';
const uiTestFounderOneId='ui-test-founder-one';
const uiTestFounderTwoId='ui-test-founder-two';
const uiTestDirectoryCompanyId='ui-test-directory-company';
const uiTestDirectoryFounderId='ui-test-founder-directory';
const uiTestInvestUrl='sms:+15555550100?body=Fixture%20investment';
const uiTestJobUrl='sms:+15555550101?body=Fixture%20job';
let AppComponent:typeof import('../src/app').App|null=null;
let fixtureDom:JSDOM|null=null;
const uiFixtureBooths=buildCompanyBoothIndex(createExhibitionLayouts([
  {
    id:uiTestCompanyId,
    name:'Fixture Company',
    summary:'Synthetic company for company-first UI coverage.',
    founders:[
      {id:uiTestFounderOneId,name:'Fixture Founder One',role:'Founder'},
      {id:uiTestFounderTwoId,name:'Fixture Founder Two',role:'Founder'},
    ],
    websiteUrl:'https://fixture.example/company',
    investUrl:uiTestInvestUrl,
    jobsUrl:uiTestJobUrl,
    venueId:'iron-works',
  },
  {
    id:'ui-test-empty-company',
    name:'Fixture Empty Company',
    summary:'Synthetic company without founder records.',
    founders:[],
    websiteUrl:'https://empty.fixture.example/company',
    investUrl:uiTestInvestUrl,
    jobsUrl:uiTestJobUrl,
    venueId:'iron-works',
  },
  {
    id:uiTestDirectoryCompanyId,
    name:'Preload Fixture Company',
    summary:'Synthetic company for directory search coverage.',
    founders:[{id:uiTestDirectoryFounderId,name:'Fixture Founder 1080',role:'Founder'}],
    websiteUrl:'https://directory.fixture.example/company',
    investUrl:uiTestInvestUrl,
    jobsUrl:uiTestJobUrl,
    venueId:'iron-works',
  },
]));

before(async()=>{
  for(const [companyId,booth] of uiFixtureBooths){
    assert.equal(companyBooths.has(companyId),false);
    companyBooths.set(companyId,booth);
    exhibitionCompanies.push(booth.record);
  }
  fixtureDom=new JSDOM('<!doctype html><div id="test-root"></div>',{url:'http://localhost'});
  Object.assign(globalThis,{window:fixtureDom.window,document:fixtureDom.window.document,HTMLElement:fixtureDom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true});
  Object.assign(globalThis,{ResizeObserver:class {observe(){}disconnect(){}}});
  AppComponent=(await import('../src/app')).App;
});

after(()=>{
  fixtureDom?.window.close();
  for(const [companyId,booth] of uiFixtureBooths){
    companyBooths.delete(companyId);
    const index=exhibitionCompanies.indexOf(booth.record);
    if(index>=0)exhibitionCompanies.splice(index,1);
  }
});

test('published booth approaches and directory founder links keep company-first SMS actions',async()=>{
  const dom=new JSDOM('<!doctype html><div id="test-root"></div>',{url:'http://localhost'});
  const popupCalls:Array<[string,string,string]>=[];
  dom.window.open=((url?:string|URL,target?:string,features?:string)=>{popupCalls.push([String(url??''),target??'',features??'']);return null;}) as typeof dom.window.open;
  Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true});
  Object.assign(globalThis,{ResizeObserver:class {observe(){}disconnect(){}}});
  const {createRoot}=await import('react-dom/client');
  const samBooth=companyBooths.get(uiTestCompanyId)!;
  const samWebsite=samBooth.record.websiteUrl;
  const expectedSamFounderNames=samBooth.record.founders.flatMap(founder=>typeof founder.name==='string'?[founder.name]:[]);
  const companyFounderNames=(element:ParentNode)=>Array.from(element.querySelectorAll<HTMLElement>('.company-founder-tile')).map(tile=>tile.querySelector('button,.company-founder-name')?.textContent?.replace(/\s*↗$/,'').trim());
  assert.ok(samWebsite);assert.equal(new URL(samWebsite).protocol,'https:');
  let paused=true,target:string|null=null;
  let emitState:(state:WorldState)=>void=()=>{};
  let selectFromWorld:(id:string)=>void=()=>{};
  const makeWorld=(host:HTMLElement,onState:(state:WorldState)=>void,onPerson:(id:string)=>void):WorldApi=>{
    emitState=onState;
    selectFromWorld=onPerson;
    const canvas=document.createElement('canvas');canvas.tabIndex=0;host.append(canvas);
    return {acknowledgeArrival(){},pause:v=>{paused=v;},setTarget:id=>{target=id;},goToCompany(){return true;},input(){},interact(){},enter(){},destroy(){canvas.remove();}};
  };
  let root=createRoot(document.getElementById('test-root')!);
  const button=(text:string)=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.includes(text))!;
  const click=async(element:HTMLElement)=>{assert.ok(element);await act(async()=>{element.focus();element.click();});};
  await act(async()=>{root.render(createElement(AppComponent!,{makeWorld}));});
  assert.equal(document.querySelector('[role="dialog"]'),null,'no role or menu barrier');
  assert.equal(document.activeElement?.tagName,'CANVAS');
  await act(async()=>selectFromWorld(uiTestFounderOneId));
  assert.deepEqual(popupCalls,[],'founder selection does not open an external destination');
  const samCard=document.querySelector('[role="dialog"]')!;
  assert.equal(samCard.getAttribute('aria-label'),'COMPANY BOOTH');
  assert.equal(samCard.querySelector('h2')?.textContent,samBooth.record.name);
  assert.deepEqual(companyFounderNames(samCard),expectedSamFounderNames);
  assert.equal(samCard.querySelectorAll('.company-founder-tile').length,2);
  assert.ok(samCard.querySelectorAll('.founder-portrait__placeholder').length>0,'synthetic founders retain the neutral portrait fallback');
  assert.equal(samCard.querySelector('.person-role,.person-summary,.notice,details'),null);
  await act(async()=>selectFromWorld(uiTestFounderTwoId));
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  await act(async()=>{selectFromWorld(`company-cover:${samBooth.companyId}`);assert.equal(popupCalls.length,0,'company cover selection does not open an external destination');});
  assert.deepEqual(popupCalls,[],'company cover opens the company-first card without navigating');
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH');
  assert.equal(document.querySelector('[role="dialog"] h2')?.textContent,samBooth.record.name);
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  await act(async()=>selectFromWorld(`company:${samBooth.companyId}`));
  assert.equal(popupCalls.length,0,'table/company route does not open an external destination');
  const samCompanyCard=document.querySelector('[role="dialog"]')!;
  assert.equal(samCompanyCard.getAttribute('aria-label'),'COMPANY BOOTH');
  assert.equal(samCompanyCard.querySelector('h2')?.textContent,samBooth.record.name);
  const boothContentOrder=Array.from(samCompanyCard.querySelectorAll('h2,h3,.company-founder-grid,.company-actions'));
  assert.deepEqual(boothContentOrder,[samCompanyCard.querySelector('h2'),samCompanyCard.querySelector('h3'),samCompanyCard.querySelector('.company-founder-grid'),samCompanyCard.querySelector('.company-actions')]);
  assert.equal(samCompanyCard.querySelector('.company-overview p')?.textContent,samBooth.record.summary);
  assert.equal(samCompanyCard.querySelector('figure'),null);
  assert.deepEqual(companyFounderNames(samCompanyCard),expectedSamFounderNames);
  const founderTiles=Array.from(samCompanyCard.querySelectorAll<HTMLElement>('.company-founder-tile'));
  assert.equal(founderTiles.length,expectedSamFounderNames.length);
  assert.ok(founderTiles.every(tile=>tile.querySelector('.founder-portrait__image,.founder-portrait__placeholder')),'each source founder has a verified portrait or neutral placeholder');
  assert.ok(founderTiles.every(tile=>!tile.querySelector('button,a')),'company-card founder tiles stay informational');
  assert.deepEqual(Array.from(samCompanyCard.querySelectorAll<HTMLElement>('[data-company-action]')).map(item=>item.textContent?.replace(/\s*↗$/,'').trim()),['I want to invest','I want a job','Website']);
  const companyInvest=samCompanyCard.querySelector('[data-company-action="invest"]') as HTMLAnchorElement;
  const companyJob=samCompanyCard.querySelector('[data-company-action="job"]') as HTMLAnchorElement;
  const companyWebsite=samCompanyCard.querySelector('[data-company-action="website"]') as HTMLAnchorElement;
  assert.equal(companyInvest.getAttribute('href'),uiTestInvestUrl);assert.equal(companyInvest.getAttribute('target'),null);assert.equal(companyInvest.rel,'noopener noreferrer');
  assert.equal(companyJob.getAttribute('href'),uiTestJobUrl);assert.equal(companyJob.getAttribute('target'),null);assert.equal(companyJob.rel,'noopener noreferrer');
  assert.equal(companyWebsite.href,new URL(samWebsite).href);assert.equal(companyWebsite.target,'_blank');assert.equal(companyWebsite.rel,'noopener noreferrer');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(document.querySelector('[role="dialog"]'),null);
  await act(async()=>selectFromWorld('company-cover:missing-company'));
  assert.equal(popupCalls.length,0,'unknown company IDs do not guess a destination');
  assert.equal(document.querySelector('[role="dialog"]'),null);
  const unsafeCompanyId='unsafe-cover-fixture';
  companyBooths.set(unsafeCompanyId,{...samBooth,companyId:unsafeCompanyId,record:{...samBooth.record,id:unsafeCompanyId,websiteUrl:'javascript:alert(1)'}});
  try{
    await act(async()=>selectFromWorld(`company-cover:${unsafeCompanyId}`));
    const unsafeWebsite=document.querySelector('[role="dialog"] [data-company-action="website"]') as HTMLButtonElement;
    assert.equal(unsafeWebsite.tagName,'BUTTON');
    assert.equal(unsafeWebsite.disabled,true);
    assert.equal(unsafeWebsite.hasAttribute('href'),false);
    assert.equal(popupCalls.length,0,'unsafe company URLs do not navigate');
  }finally{companyBooths.delete(unsafeCompanyId);}
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(Array.from(document.querySelectorAll('button')).some(item=>item.textContent?.includes('Directory')),false,'normal walking HUD has no player-facing directory action');
  await act(async()=>emitState({place:'iron-works',x:6,z:0,nearby:null,fps:60,arriving:false}));
  const touchAction=document.querySelector('.touch-action') as HTMLElement;
  assert.ok(touchAction);
  assert.equal(acceptsWorldKey(touchAction,'w',false),true);
  assert.equal(acceptsWorldKey(touchAction,'Enter',false),false);
  assert.equal(acceptsWorldKey(touchAction,' ',false),false);
  assert.equal(acceptsWorldKey(touchAction,'e',false),false);
  await click(document.querySelector('[aria-label="Expand neighborhood map"]') as HTMLElement);
  assert.equal(paused,true);
  await act(async()=>{document.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));});
  assert.equal(paused,false);assert.equal(document.activeElement?.tagName,'CANVAS','Escape from expanded map restores keyboard-enabled world');
  const firstNoFounder=uiFixtureBooths.get('ui-test-empty-company')!;
  await act(async()=>selectFromWorld(`company:${firstNoFounder.companyId}`));
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH');
  assert.equal(document.querySelector('[role="dialog"] h2')?.textContent,firstNoFounder.record.name);
  assert.ok(document.querySelector('[role="dialog"]')?.textContent?.includes('Founder details unavailable'));
  assert.equal(document.querySelectorAll('[data-company-action]:disabled').length,0);
  assert.equal(document.querySelectorAll('[data-company-action]').length,3);
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(paused,false);assert.equal(document.activeElement?.tagName,'CANVAS');
  const firstApproachedFounderId=uiTestFounderOneId,secondApproachedFounderId=uiTestFounderTwoId;
  const boothFounderIds=samBooth.record.founders.flatMap(item=>typeof item==='object'&&item!==null&&'id' in item&&typeof item.id==='string'?[item.id]:[]);
  assert.ok(boothFounderIds.includes(firstApproachedFounderId)&&boothFounderIds.includes(secondApproachedFounderId),'the booth contains both tested founders');
  await act(async()=>emitState({place:'iron-works',x:6,z:0,nearby:firstApproachedFounderId,fps:60,arriving:false}));
  assert.equal(document.querySelector('.neighborhood-map'),null,'nearby context uses a Map button, not a second scene-covering panel');
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH','approaching a founder opens the company-first booth view');
  assert.equal(document.querySelector('[role="dialog"] h2')?.textContent,samBooth.record.name);
  assert.deepEqual(companyFounderNames(document.querySelector('[role="dialog"]')!),expectedSamFounderNames);
  assert.equal(document.querySelector('[role="dialog"] .founder-greeting'),null,'approach does not replace the company with a founder-only card');
  assert.deepEqual(Array.from(document.querySelectorAll('[role="dialog"] [data-company-action]')).map(item=>item.textContent?.replace(/\s*↗$/,'').trim()),['I want to invest','I want a job','Website']);
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(paused,false);assert.equal(document.activeElement?.tagName,'CANVAS');
  await act(async()=>emitState({place:'iron-works',x:6.1,z:0,nearby:firstApproachedFounderId,fps:60,arriving:false}));
  assert.equal(document.querySelector('[role="dialog"]'),null,'dismissing the card while still nearby does not reopen it');
  await act(async()=>emitState({place:'iron-works',x:6.2,z:0,nearby:secondApproachedFounderId,fps:60,arriving:false}));
  assert.equal(document.querySelector('[role="dialog"]'),null,'another founder at the same booth does not reopen the company card');
  await act(async()=>emitState({place:'iron-works',x:6.4,z:0,nearby:null,fps:60,arriving:false}));
  await act(async()=>emitState({place:'iron-works',x:6.5,z:0,nearby:secondApproachedFounderId,fps:60,arriving:false}));
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH','leaving and returning opens the company card again');
  await act(async()=>emitState({place:'iron-works',x:6.6,z:0,nearby:firstApproachedFounderId,fps:60,arriving:false}));
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH','an open company card is not interrupted by a proximity change');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  await act(async()=>emitState({place:'iron-works',x:6.7,z:0,nearby:null,fps:60,arriving:false}));
  await act(async()=>emitState({place:'iron-works',x:6.8,z:0,nearby:`company:${samBooth.companyId}`,fps:60,arriving:false}));
  assert.equal(document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),'COMPANY BOOTH','company-level approach cues open the same company-first view');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  await act(async()=>emitState({place:'yc-560',x:5.7,z:-11.6,nearby:'yc580:devin-dash',fps:60,arriving:false}));
  assert.ok(document.querySelector('.nearby')?.textContent?.includes('Learn about Devin at Devin Dash'));
  assert.equal(document.querySelector('.touch-action')?.getAttribute('aria-label'),'Learn about Devin at Devin Dash');
  assert.equal(paused,true,'walking up to Devin Dash opens the information panel');
  const cafeteriaInfo=document.querySelector('[role="dialog"]')!;
  assert.equal(cafeteriaInfo.getAttribute('aria-label'),`${VENUE_LABELS['yc-560']} / DEVIN DASH`);
  assert.equal(cafeteriaInfo.querySelector('h2')?.textContent,'Meet Devin');
  assert.ok(cafeteriaInfo.textContent?.includes('write, run, and test code'));
  assert.ok(cafeteriaInfo.textContent?.includes('informational only'));
  assert.ok(cafeteriaInfo.textContent?.includes('does not place orders or collect personal details'));
  assert.equal(cafeteriaInfo.querySelectorAll('form,input,textarea').length,0);
  assert.doesNotMatch(cafeteriaInfo.textContent??'',/Choose a snack|checkout|your tray/i);
  const devinLink=cafeteriaInfo.querySelector('a')!;
  assert.equal(devinLink.getAttribute('href'),'https://devin.ai/');
  assert.equal(devinLink.getAttribute('target'),'_blank');
  assert.equal(devinLink.getAttribute('rel'),'noopener noreferrer');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(paused,false);assert.equal(document.activeElement?.tagName,'CANVAS');
  assert.equal(document.querySelector('[role="dialog"]'),null,'closing the counter does not reopen it until the player leaves');
  await act(async()=>emitState({place:'yc-560',x:4.65,z:-11.2,nearby:'yc580:partner:tom-blomfield',fps:60,arriving:false}));
  await click(document.querySelector('.nearby-compact') as HTMLElement);
  const tom=document.querySelector('[role="dialog"]')!;
  assert.equal(tom.querySelector('h2')?.textContent,'Tom Blomfield');
  await click(tom.querySelector('summary') as HTMLElement);
  assert.equal(tom.querySelector('details')?.open,true);
  assert.match(tom.querySelector('details[open]')?.textContent??'',/Devin Dash is the counter/);
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  await act(async()=>emitState({place:'yc-560',x:5.7,z:-11.6,nearby:'yc580:devin-dash',fps:60,arriving:false}));
  assert.equal(document.querySelector('[role="dialog"] h2')?.textContent,'Meet Devin');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  await act(async()=>emitState({place:'street',x:12.25,z:-1.55,nearby:'street-food:little-tortilla',fps:60,arriving:false}));
  assert.ok(document.querySelector('.nearby')?.textContent?.includes('LITTLE TORTILLA'));
  assert.equal(document.querySelector('.touch-action')?.getAttribute('aria-label'),'Open Devin Dash at LITTLE TORTILLA');
  await click(document.querySelector('.nearby-compact') as HTMLElement);
  const streetFoodMenu=document.querySelector('[role="dialog"]')!;
  assert.equal(streetFoodMenu.querySelector('.modal-head .eyebrow')?.textContent,'LITTLE TORTILLA / DEVIN DASH');
  assert.equal(streetFoodMenu.querySelector('h2')?.textContent,'Devin Dash');
  assert.ok(streetFoodMenu.textContent?.includes('Choose a snack.'));
  assert.doesNotMatch(Array.from(streetFoodMenu.querySelectorAll('.preview-actions button')).map(item=>item.textContent).join(''),/↗/);
  await click(button('Three tacos'));
  const streetFoodTray=document.querySelector('[role="dialog"]')!;
  assert.equal(streetFoodTray.querySelector('h2')?.textContent,'Your tray');
  assert.equal(streetFoodTray.querySelector('[role="status"]')?.textContent,'Three tacos added to your tray.');
  assert.doesNotMatch(streetFoodTray.textContent??'',/simulated|No order was sent|paid for|delivered/);
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(paused,false);assert.equal(document.activeElement?.tagName,'CANVAS');
  await act(async()=>root.unmount());

  // A browser without WebGL restores directory context to the linked company action.
  root=createRoot(document.getElementById('test-root')!);
  const warn=console.warn;console.warn=()=>{};
  try{await act(async()=>{root.render(createElement(AppComponent!,{makeWorld:()=>{throw Error('WebGL unavailable');}}));});}finally{console.warn=warn;}
  await click(button('Explore the directory'));
  const input=document.querySelector('input')!;
  assert.equal(acceptsWorldKey(input,'w',false),false,'typing in search never moves the avatar');
  assert.equal(acceptsWorldKey(input,'w',true),false,'dialogs pause movement');
  await act(async()=>{Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value')!.set!.call(input,'Preload');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));});
  const leo=Array.from(document.querySelectorAll<HTMLElement>('[data-founder-id]')).find(b=>b.textContent?.includes('Fixture Founder 1080'))!;
  assert.equal(leo.dataset.founderId,uiTestDirectoryFounderId);
  await click(leo);
  assert.equal(document.querySelector('.modal-head .eyebrow')?.textContent,'COMPANY BOOTH');
  assert.equal(document.querySelector('[role="dialog"] h2')?.textContent,'Preload Fixture Company');
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.ok(document.querySelector('[aria-label="THE EXHIBITION / COMPANY DIRECTORY"]'));
  assert.equal((document.activeElement as HTMLElement).dataset.companyId,uiTestDirectoryCompanyId,'close returns focus to the linked company action');
  assert.equal((document.querySelector('input') as HTMLInputElement).value,'Preload');
  await act(async()=>root.unmount());dom.window.close();
});

test('reduced motion freezes idle marker transforms, including changes at runtime',()=>{
  assert.deepEqual(ambientMotion(0,true),ambientMotion(50,true));
  assert.deepEqual(ambientMotion(50,true),{rotation:0,pinY:2.7,ringScale:1});
  assert.notDeepEqual(ambientMotion(0,false),ambientMotion(1,false));
});

test('horizontal orbit has no stop, vertical orbit remains above ground',()=>{
  let angles={yaw:0,elevation:.3};
  for(let i=0;i<100;i++)angles=orbitAngles(angles.yaw,angles.elevation,100,100);
  assert.ok(angles.yaw< -Math.PI*4);assert.equal(angles.elevation,CAMERA_ELEVATION.max);
  angles=orbitAngles(angles.yaw,angles.elevation,0,-100000);
  assert.equal(angles.elevation,CAMERA_ELEVATION.min);assert.ok(Math.sin(angles.elevation)>0);
});
test('orbit drag starts at the existing click movement threshold',()=>{
  assert.equal(isOrbitDragStarted(7.99,0),false);
  assert.equal(isOrbitDragStarted(8,0),true);
  assert.equal(isOrbitDragStarted(0,8),true);
  assert.equal(isOrbitDragStarted(6,6),true);
});
test('walk-in doors cannot bounce after a transition and rearm after walking away',()=>{
  assert.equal(doorStep(1,true,true).cross,true);
  for(let frame=0;frame<100;frame++)assert.deepEqual(doorStep(1,false,true),{cross:false,armed:false});
  assert.equal(doorStep(5,false,true).armed,true);
  assert.equal(doorStep(1,true,true).cross,true);
  assert.equal(doorStep(1,true,false).cross,false,'paused game never changes rooms');
});
test('all street entries require a directional crossing through their own doorway width',()=>{
  for(const entry of Object.values(STREET_ENTRANCES)){
    const before={x:entry.approach.x+entry.outward.x*.2,z:entry.approach.z+entry.outward.z*.2};
    const after={x:entry.approach.x-entry.outward.x*.2,z:entry.approach.z-entry.outward.z*.2};
    assert.equal(crossedVenueEntrance(before,after,entry,true,true),true,entry.address);
    assert.equal(crossedVenueEntrance(after,before,entry,true,true),false,'walking away cannot enter');
    assert.equal(crossedVenueEntrance(before,{x:after.x+entry.halfWidth+1,z:after.z},entry,true,true),true,'a diagonal endpoint may leave the width when its doorway-plane intersection is inside');
    const outside=entry.halfWidth+.1,sideX=entry.outward.z*outside,sideZ=-entry.outward.x*outside;
    const outsideBefore={x:entry.approach.x+entry.outward.x*.2+sideX,z:entry.approach.z+entry.outward.z*.2+sideZ};
    const outsideAfter={x:entry.approach.x-entry.outward.x*.2+sideX,z:entry.approach.z-entry.outward.z*.2+sideZ};
    assert.equal(crossedVenueEntrance(outsideBefore,outsideAfter,entry,true,true),false,'a doorway-plane intersection outside the width is rejected');
    assert.equal(crossedVenueEntrance(before,after,entry,false,true),false,'disarmed doorway cannot bounce');
    assert.equal(crossedVenueEntrance(before,after,entry,true,false),false,'pause prevents transitions');
  }
});
test('hand arrival releases the grounded avatar then withdraws, without a menu action',()=>{
  assert.equal(arrivalFrame(0,false).playerY,10);
  assert.equal(arrivalFrame(1.5,false).playerY,0);
  assert.equal(arrivalFrame(2,false).active,false);assert.equal(arrivalFrame(2,false).visible,true);
  assert.equal(arrivalFrame(3,false).visible,false);
  assert.equal(arrivalFrame(0,true).playerY,0);assert.equal(arrivalFrame(1,true).active,false);
});

test('street photo booth opens from its prompt or E',{skip:!PHOTO_BOOTH_ENABLED},async()=>{
  const dom=new JSDOM('<!doctype html><div id="test-root"></div>',{url:'http://localhost'});
  Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true});
  Object.assign(globalThis,{ResizeObserver:class {observe(){}disconnect(){}}});
  const {createRoot}=await import('react-dom/client');
  let paused=false,stateUpdate:(state:WorldState)=>void=()=>{},pressE=()=>{};
  const makeWorld=(host:HTMLElement,onState:(state:WorldState)=>void,_onPerson:(id:string)=>void,onPhotoBooth?:()=>void):WorldApi=>{
    const canvas=document.createElement('canvas');canvas.tabIndex=0;host.append(canvas);stateUpdate=onState;pressE=()=>onPhotoBooth?.();
    return {acknowledgeArrival(){},pause:value=>{paused=value;},setTarget(){},goToCompany(){return true;},input(){},interact(){pressE();},enter(){pressE();},destroy(){canvas.remove();}};
  };
  const root=createRoot(document.getElementById('test-root')!);
  const button=(label:string)=>Array.from(document.querySelectorAll('button')).find(item=>item.textContent?.includes(label))!;
  const click=async(element:HTMLElement)=>{assert.ok(element);await act(async()=>{element.focus();element.click();});};
  await act(async()=>root.render(createElement(AppComponent!,{makeWorld})));
  await act(async()=>stateUpdate({place:'street',x:8,z:6.5,nearby:'photo-booth',fps:60,arriving:false}));
  assert.ok(document.querySelector('.photo-booth-nearby')?.textContent?.includes('YC Demo Day'));
  const compactEntry=document.querySelector<HTMLButtonElement>('.photo-booth-nearby .nearby-compact');
  assert.ok(compactEntry);
  assert.equal(compactEntry.getAttribute('aria-label'),'Enter the YC Demo Day retro photo booth');
  await click(compactEntry);
  assert.ok(document.querySelector('[aria-label="YC DEMO DAY / RETRO PHOTO BOOTH"]'));
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(paused,false);
  await click(document.querySelector('.photo-booth-nearby > div button') as HTMLElement);
  assert.ok(document.querySelector('[aria-label="YC DEMO DAY / RETRO PHOTO BOOTH"]'));
  assert.ok(document.querySelector('.photobooth-status')?.textContent?.includes('Camera off'));
  assert.equal(paused,true);
  await click(document.querySelector('[aria-label="Close dialog"]') as HTMLElement);
  assert.equal(paused,false);
  await act(async()=>pressE());
  assert.ok(document.querySelector('[aria-label="YC DEMO DAY / RETRO PHOTO BOOTH"]'));
  await act(async()=>root.unmount());dom.window.close();
});

test('expanded area map opens a local guide with typed, venue-aware directions',async()=>{
  const dom=new JSDOM('<!doctype html><div id="test-root"></div>',{url:'http://localhost'});
  const globals=globalThis as unknown as Record<string,unknown>;
  const previous={window:globals.window,document:globals.document,HTMLElement:globals.HTMLElement,ResizeObserver:globals.ResizeObserver,IS_REACT_ACT_ENVIRONMENT:globals.IS_REACT_ACT_ENVIRONMENT};
  Object.assign(globals,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true,ResizeObserver:class{observe(){}disconnect(){}}});
  const {createRoot}=await import('react-dom/client');
  let paused=false,stateUpdate:(state:WorldState)=>void=()=>{};
  const makeWorld=(host:HTMLElement,onState:(state:WorldState)=>void):WorldApi=>{
    stateUpdate=onState;
    const canvas=document.createElement('canvas');canvas.tabIndex=0;host.append(canvas);
    return {acknowledgeArrival(){},pause:value=>{paused=value;},setTarget(){},goToCompany(){return true;},input(){},interact(){},enter(){},destroy(){canvas.remove();}};
  };
  const root=createRoot(document.getElementById('test-root')!);
  const click=async(element:HTMLElement)=>{assert.ok(element);await act(async()=>{element.focus();element.click();});};
  try{
    await act(async()=>root.render(createElement(AppComponent!,{makeWorld})));
    assert.equal(Array.from(document.querySelectorAll('button')).some(button=>button.textContent?.includes('Ask the guide')),false,'guide entry does not add another persistent HUD control');
    await click(document.querySelector('[aria-label="Expand neighborhood map"]') as HTMLElement);
    assert.equal(paused,true);
    await click(Array.from(document.querySelectorAll('button')).find(button=>button.textContent?.includes('Ask the guide')) as HTMLElement);
    const dialog=document.querySelector('[aria-label="SIMULATED GUIDE / LOCAL ANSWERS"]')!;
    assert.ok(dialog);
    assert.ok(dialog.textContent?.includes('no live chatbot or service is connected'));
    const input=dialog.querySelector('input') as HTMLInputElement;
    const setter=Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value')!.set!;
    await act(async()=>{setter.call(input,'Where is the cafeteria?');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));});
    await click(dialog.querySelector('.wayfinding-guide__form button') as HTMLElement);
    assert.match(dialog.querySelector('[role="log"]')?.textContent??'',/Where is the cafeteria\?.*brown 560.*cafeteria/s);
    await act(async()=>stateUpdate({place:'yc-560',x:0,z:0,nearby:null,fps:60,arriving:false}));
    await act(async()=>{setter.call(input,'Where is Devin Dash?');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));});
    await click(dialog.querySelector('.wayfinding-guide__form button') as HTMLElement);
    assert.match(dialog.querySelector('[role="log"]')?.textContent??'',/already inside brown 560/);
    assert.match(dialog.querySelector('[role="log"]')?.textContent??'',/Devin Dash is an informational counter and does not place orders/);
    assert.match(dialog.querySelector('[role="log"]')?.textContent??'',/Use the YC Partner Simulator kiosk to open the simulator/s);
    await act(async()=>document.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
    assert.equal(document.querySelector('[role="dialog"]'),null);
    assert.equal(paused,false);
  }finally{
    await act(async()=>root.unmount());
    dom.window.close();
    for(const [key,value] of Object.entries(previous)){if(value===undefined)delete globals[key];else globals[key]=value;}
  }
});


test('company search replaces the booth Map control and moves to a matching booth',async()=>{
  const dom=new JSDOM('<!doctype html><div id="test-root"></div>',{url:'http://localhost/embed/'});
  const globals=globalThis as unknown as Record<string,unknown>;
  const previous={window:globals.window,document:globals.document,HTMLElement:globals.HTMLElement,ResizeObserver:globals.ResizeObserver,IS_REACT_ACT_ENVIRONMENT:globals.IS_REACT_ACT_ENVIRONMENT};
  Object.assign(globals,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true,ResizeObserver:class{observe(){}disconnect(){}}});
  const {createRoot}=await import('react-dom/client');
  let report:(state:WorldState)=>void=()=>{};
  let select:(id:string)=>void=()=>{};
  const visited:(string|null)[]=[];
  const makeWorld=(host:HTMLElement,onState:(state:WorldState)=>void,onPerson:(id:string)=>void):WorldApi=>{
    report=onState;
    select=onPerson;
    const canvas=document.createElement('canvas');
    canvas.tabIndex=0;
    host.append(canvas);
    return {acknowledgeArrival(){},pause(){},setTarget(){},goToCompany(id){visited.push(id);return true;},input(){},interact(){},enter(){},destroy(){canvas.remove();}};
  };
  const root=createRoot(document.getElementById('test-root')!);
  try{
    await act(async()=>root.render(createElement(AppComponent!,{makeWorld,embedded:true})));
    await act(async()=>report({place:'street',x:0,z:0,nearby:null,fps:60,arriving:false}));
    assert.ok(document.querySelector('.game-embed .game-tools input[type="search"]'));
    assert.equal(document.querySelector('.game-embed .sound-toggle')?.getAttribute('aria-pressed'),'false');
    assert.equal(document.querySelector('.open-full-game')?.getAttribute('target'),'_blank');
    await act(async()=>select('company:rodeo-robotics'));
    const company=document.querySelector('[role="dialog"]')!;
    assert.equal(company.querySelector('.neighborhood-map-toggle'),null);
    assert.match(company.querySelector('.company-overview p')?.textContent??'',/servicing and maintaining vehicles/);
    assert.equal(company.querySelector('.company-overview a')?.getAttribute('href'),'https://www.ycombinator.com/companies/rodeo-robotics');
    const input=company.querySelector('input[type="search"]') as HTMLInputElement;
    const setter=Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value')!.set!;
    await act(async()=>{input.focus();setter.call(input,'Maritime');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));});
    assert.match(company.querySelector('.booth-search-results button')?.textContent??'',/Maritime/);
    await act(async()=>input.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})));
    assert.deepEqual(visited,['maritime']);
    assert.equal(document.querySelector('[role="dialog"]'),null);
    assert.equal(document.activeElement?.tagName,'CANVAS');
  }finally{
    await act(async()=>root.unmount());
    dom.window.close();
    for(const [key,value] of Object.entries(previous)){if(value===undefined)delete globals[key];else globals[key]=value;}
  }
});
