import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,type WebGLRenderer} from 'three';
import {act,createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {renderToStaticMarkup} from 'react-dom/server';
import {JSDOM} from 'jsdom';
import {installEdgeFog} from '../src/neighborhood/edgeFog';
import {NeighborhoodMap} from '../src/neighborhood/NeighborhoodMap';
import {AREA_MAP_LAYOUT,areaMapHeading,areaMapPlayer,type AreaPlace} from '../src/neighborhood/areaMap';
import {RUNTIME_VENUES} from '../src/runtime-venues';
import {streetEntranceForVenue} from '../src/venue-navigation';

const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≈ ${b}`);
test('street haze still fades the cutoff and turns off in the exhibition',()=>{
  const material=new MeshStandardMaterial(),fog=installEdgeFog(material);
  const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <fog_fragment>',uniforms:{} as Record<string,{value:number}>};
  material.onBeforeCompile(shader as never,{} as WebGLRenderer);
  assert.match(shader.fragmentShader,/edgeHaze=max\(avenueEnd,michiganEnd\)/);
  fog.setStreet(false);assert.equal(shader.uniforms.edgeFogEnabled.value,0);
  fog.setStreet(true);assert.equal(shader.uniforms.edgeFogEnabled.value,1);
  material.dispose();
});

test('exactly three separate buildings: white industrial580 beside560, Iron Works across560',()=>{
  const buildings=AREA_MAP_LAYOUT.buildings;
  assert.deepEqual(buildings.map(b=>b.id).sort(),['iron-works','yc-560','yc-580']);
  const industrial=buildings.find(b=>b.id==='yc-580')!,yc=buildings.find(b=>b.id==='yc-560')!,iron=buildings.find(b=>b.id==='iron-works')!;
  assert.equal(industrial.label,'580');assert.equal(industrial.detail,'Industrial');assert.equal(yc.label,'560');
  assert.ok(industrial.rect.x+industrial.rect.width<=yc.rect.x);
  assert.ok(industrial.rect.y+industrial.rect.height<AREA_MAP_LAYOUT.street.minZ);
  assert.equal(yc.rect.y,industrial.rect.y);
  const ironCenter=iron.rect.x+iron.rect.width/2,ycCenter=yc.rect.x+yc.rect.width/2;
  close(ironCenter,streetEntranceForVenue('iron-works').approach.x);
  assert.ok(Math.abs(ironCenter-ycCenter)<=1,'Iron Works remains opposite560 after the one-unit TBPN clearance shift');
  assert.ok(iron.rect.y>AREA_MAP_LAYOUT.street.maxZ);
});

test('street marker moves in both axes without geographic scaling or stale centering',()=>{
  const a=areaMapPlayer('street',-20,-4),b=areaMapPlayer('street',25,6);
  assert.deepEqual(a,{x:-20,y:-4});assert.deepEqual(b,{x:25,y:6});
  const edge=areaMapPlayer('street',1e5,-1e5),{street}=AREA_MAP_LAYOUT;
  assert.deepEqual(edge,{x:street.maxX,y:street.minZ});
  const invalid=areaMapPlayer('street',NaN,Infinity);
  assert.ok(Number.isFinite(invalid.x)&&Number.isFinite(invalid.y));
});

test('heading agrees with world movement, independently of orbit camera',()=>{
  for(const heading of [0,Math.PI/2,Math.PI,Math.PI*1.5,-.7,8]){
    const expected=(Math.atan2(Math.sin(heading),-Math.cos(heading))*180/Math.PI+360)%360;
    close(areaMapHeading(heading),expected);
  }
});

test('indoor motion stays in the active schematic block; hall alias is Iron Works',()=>{
  for(const venue of RUNTIME_VENUES){
    const {movementBounds:b}=venue,rect=AREA_MAP_LAYOUT.buildings.find(v=>v.id===venue.id)!.rect;
    const a=areaMapPlayer(venue.id,-b.x,b.minZ),c=areaMapPlayer(venue.id,b.x,b.maxZ);
    assert.ok(venue.id==='iron-works'?a.x>c.x&&a.y>c.y:a.x<c.x&&a.y<c.y);
    for(const point of [a,c,areaMapPlayer(venue.id,-1e6,1e6)]){
      assert.ok(point.x>rect.x&&point.x<rect.x+rect.width);
      assert.ok(point.y>rect.y&&point.y<rect.y+rect.height);
    }
  }
  assert.deepEqual(areaMapPlayer('hall',0,4),areaMapPlayer('iron-works',0,4));
  assert.equal(areaMapHeading(0,'yc-580'),180);
  assert.equal(areaMapHeading(0,'iron-works'),0,'south-side interior exit faces back toward the street');
});

test('mounted map follows walking, each venue transition, expansion and return without remount',async()=>{
  const dom=new JSDOM('<div id="root"></div>'),g=globalThis as unknown as Record<string,unknown>;
  const old={window:g.window,document:g.document,IS_REACT_ACT_ENVIRONMENT:g.IS_REACT_ACT_ENVIRONMENT};
  Object.assign(g,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true});
  const root=createRoot(dom.window.document.getElementById('root')!);
  try{
    const render=async(place:AreaPlace,x:number,z:number,expanded=false)=>{
      await act(async()=>root.render(createElement(NeighborhoodMap,{place,x,z,expanded})));
      const marker=dom.window.document.querySelector('.area-map__player')!,expected=areaMapPlayer(place,x,z);
      close(Number(marker.getAttribute('data-player-x')),expected.x);
      close(Number(marker.getAttribute('data-player-y')),expected.y);
      assert.equal(marker.getAttribute('data-player-venue'),place==='hall'?'iron-works':place);
      assert.equal(dom.window.document.querySelectorAll('[data-active="true"]').length,place==='street'?0:1);
      return marker.getAttribute('transform');
    };
    assert.notEqual(await render('street',-15,-5),await render('street',14,5));
    for(const place of ['yc-580','yc-560','iron-works'] as const){
      const outside=await render('street',14,0),inside=await render(place,0,5);
      assert.notEqual(outside,inside);
      assert.notEqual(inside,await render(place,5,-15));
      assert.equal(await render(place,5,-15,true),await render(place,5,-15));
    }
    assert.equal(await render('street',10,3),'translate(10 3)');
  }finally{await act(async()=>root.unmount());Object.assign(g,old);dom.window.close();}
});

test('map-only interface omits controls legend, precise entrances and roster/room data',()=>{
  const html=renderToStaticMarkup(createElement(NeighborhoodMap,{place:'yc-580',x:0,z:0,expanded:true,streetEntrance:{x:9876,z:5432}}));
  assert.equal((html.match(/data-venue-id=/g)??[]).length,3);
  assert.ok(!/9876|5432|<a\b|<button\b|Directory|ODbL|Drag|WALKABLE|scale|attendance|founder|table/i.test(html));
  assert.match(html,/Schematic/);
  const door=renderToStaticMarkup(createElement(NeighborhoodMap,{place:'street',x:0,z:0,nearby:'door'}));
  assert.match(door,/aria-haspopup="dialog"/);assert.ok(!door.includes('<svg'));
  assert.match(door,/>Map</);
});
