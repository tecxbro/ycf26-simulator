import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {act,createElement} from 'react';
import {PhotoBooth} from '../src/photo-booth';

async function mountBooth(getUserMedia:(constraints:MediaStreamConstraints)=>Promise<MediaStream>){
  const dom=new JSDOM('<!doctype html><div id="test-root"></div>',{url:'http://localhost'});
  const globals=['window','document','HTMLElement','navigator','IS_REACT_ACT_ENVIRONMENT'] as const;
  const oldGlobals=new Map(globals.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true});
  Object.defineProperty(globalThis,'navigator',{configurable:true,writable:true,value:dom.window.navigator});
  Object.defineProperty(dom.window.navigator,'mediaDevices',{configurable:true,value:{getUserMedia}});
  const context=makeContext(),drawnSources:unknown[]=[],paintedText:string[]=[],downloads:string[]=[],createdUrls:string[]=[],revokedUrls:string[]=[],mimeTypes:string[]=[];
  const canvasProto=dom.window.HTMLCanvasElement.prototype,mediaProto=dom.window.HTMLMediaElement.prototype,anchorProto=dom.window.HTMLAnchorElement.prototype;
  const oldGetContext=Object.getOwnPropertyDescriptor(canvasProto,'getContext'),oldToBlob=Object.getOwnPropertyDescriptor(canvasProto,'toBlob'),oldPlay=Object.getOwnPropertyDescriptor(mediaProto,'play'),oldSrcObject=Object.getOwnPropertyDescriptor(mediaProto,'srcObject'),oldAnchorClick=Object.getOwnPropertyDescriptor(anchorProto,'click');
  Object.defineProperty(canvasProto,'getContext',{configurable:true,value:()=>context});
  Object.defineProperty(canvasProto,'toBlob',{configurable:true,value:(callback:BlobCallback,type?:string)=>{mimeTypes.push(type||'');callback(new Blob(['local print'],{type:type||'image/png'}));}});
  Object.defineProperty(mediaProto,'play',{configurable:true,value:()=>Promise.resolve()});
  let srcObject:unknown=null;Object.defineProperty(mediaProto,'srcObject',{configurable:true,get:()=>srcObject,set:value=>{srcObject=value;}});
  Object.defineProperty(anchorProto,'click',{configurable:true,value:function(this:HTMLAnchorElement){downloads.push(this.download);}});
  const oldCreateObjectURL=Object.getOwnPropertyDescriptor(URL,'createObjectURL'),oldRevokeObjectURL=Object.getOwnPropertyDescriptor(URL,'revokeObjectURL');
  let urlIndex=0;
  Object.defineProperty(URL,'createObjectURL',{configurable:true,value:()=>{const url=`blob:local-print-${++urlIndex}`;createdUrls.push(url);return url;}});
  Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:(url:string)=>revokedUrls.push(url)});
  const {createRoot}=await import('react-dom/client');
  const root=createRoot(document.getElementById('test-root')!);
  await act(async()=>root.render(createElement(PhotoBooth)));
  const button=(text:string)=>Array.from(document.querySelectorAll('button')).find(item=>item.textContent?.includes(text))!;
  const click=async(element:HTMLElement)=>{assert.ok(element);await act(async()=>{element.click();await Promise.resolve();});};
  let cleaned=false;
  async function cleanup(){
    if(cleaned)return;cleaned=true;
    await act(async()=>root.unmount());
    for(const [name,descriptor] of oldGlobals){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else Reflect.deleteProperty(globalThis,name);}
    restore(canvasProto,'getContext',oldGetContext);restore(canvasProto,'toBlob',oldToBlob);restore(mediaProto,'play',oldPlay);restore(mediaProto,'srcObject',oldSrcObject);restore(anchorProto,'click',oldAnchorClick);
    restore(URL,'createObjectURL',oldCreateObjectURL);restore(URL,'revokeObjectURL',oldRevokeObjectURL);dom.window.close();
  }
  return {dom,root,button,click,drawnSources,paintedText,downloads,createdUrls,revokedUrls,mimeTypes,getSrcObject:()=>srcObject,cleanup};
  function makeContext(){
    const value={fillStyle:'',strokeStyle:'',lineWidth:1,textAlign:'left',font:'',fillRect(){},strokeRect(){},beginPath(){},arc(){},fill(){},moveTo(){},lineTo(){},closePath(){},save(){},rect(){},clip(){},translate(){},scale(){},drawImage(source:unknown){drawnSources.push(source);},restore(){},fillText(text:string){paintedText.push(text);}};
    return value as unknown as CanvasRenderingContext2D;
  }
}

function restore(target:object,name:PropertyKey,descriptor:PropertyDescriptor|undefined){if(descriptor)Object.defineProperty(target,name,descriptor);else Reflect.deleteProperty(target,name);}

test('camera remains off until consent; current-frame gating and consecutive local captures survive retake',async()=>{
  let requests=0,stopped=0;const constraints:MediaStreamConstraints[]=[];
  const track={stop(){stopped++;}} as unknown as MediaStreamTrack;
  const stream={getTracks:()=>[track]} as unknown as MediaStream;
  const booth=await mountBooth(async value=>{requests++;constraints.push(value);return stream;});
  try{
    assert.equal(requests,0,'rendering the booth never requests camera access');
    await booth.click(booth.button('Turn on camera'));
    assert.equal(requests,1,'only the explicit button requests camera access');
    assert.deepEqual(constraints[0],{video:{facingMode:'user'},audio:false});
    const video=booth.dom.window.document.querySelector('video')!;
    Object.defineProperty(video,'videoWidth',{configurable:true,value:640});Object.defineProperty(video,'videoHeight',{configurable:true,value:480});Object.defineProperty(video,'readyState',{configurable:true,value:1});
    await act(async()=>video.dispatchEvent(new booth.dom.window.Event('loadedmetadata',{bubbles:true})));
    assert.equal(booth.dom.window.document.querySelector('.photobooth-capture'),null,'metadata alone is not a current video frame');
    Object.defineProperty(video,'readyState',{configurable:true,value:2});
    await act(async()=>video.dispatchEvent(new booth.dom.window.Event('loadeddata',{bubbles:true})));
    await booth.click(booth.button('Take the picture'));
    assert.ok(booth.drawnSources.includes(video),'the print uses the locally previewed video frame');
    assert.ok(booth.dom.window.document.querySelector('img[alt="YC Demo Day photo print created locally"]'));
    assert.ok(booth.paintedText.includes('YC DEMO DAY'));
    assert.deepEqual(booth.mimeTypes,['image/png']);
    assert.equal(booth.createdUrls.length,1);
    await booth.click(booth.button('Take another'));
    assert.strictEqual(booth.dom.window.document.querySelector('video'),video,'retake keeps the same video element mounted');
    assert.strictEqual(booth.getSrcObject(),stream,'retake keeps the live stream attached');
    assert.ok(booth.button('Take the picture'),'a ready current frame can be captured again');
    await booth.click(booth.button('Take the picture'));
    assert.equal(booth.drawnSources.filter(source=>source===video).length,2,'both captures use the camera, not the illustration fallback');
    assert.ok(booth.dom.window.document.querySelector('img[alt="YC Demo Day photo print created locally"]'));
    assert.equal(booth.createdUrls.length,2);
    assert.deepEqual(booth.revokedUrls,[booth.createdUrls[0]],'the replaced print preview is revoked');
    await booth.click(booth.button('Download print'));
    assert.deepEqual(booth.downloads,['yc-demo-day-f26-print.png']);
    await booth.cleanup();
    assert.equal(stopped,1,'closing the booth stops its camera track');
    assert.deepEqual(booth.revokedUrls,booth.createdUrls,'closing the booth revokes its in-memory preview');
  }finally{await booth.cleanup();}
});

test('denied camera access offers and downloads an illustrated no-camera print',async()=>{
  let requests=0;
  const booth=await mountBooth(async()=>{requests++;throw new Error('permission denied');});
  try{
    await booth.click(booth.button('Turn on camera'));
    assert.equal(requests,1);
    assert.ok(booth.dom.window.document.querySelector('[role="status"]')?.textContent?.includes('No photo was taken'));
    await booth.click(booth.button('Create a no-camera print'));
    assert.ok(booth.dom.window.document.querySelector('img[alt="Illustrated YC Demo Day print with no photo"]'));
    assert.ok(booth.dom.window.document.querySelector('[role="status"]')?.textContent?.includes('No photo was taken'),'the permission denial copy remains after the fallback succeeds');
    assert.ok(booth.button('Try camera again'),'the denied state keeps a camera retry action available');
    assert.equal(booth.drawnSources.length,0,'the alternative is generated artwork, not a hidden camera capture');
    assert.ok(booth.paintedText.includes('NO CAMERA? NO PROBLEM.'));
    assert.ok(booth.paintedText.includes('YC DEMO DAY'));
    await booth.click(booth.button('Download print'));
    assert.deepEqual(booth.downloads,['yc-demo-day-f26-print.png']);
  }finally{await booth.cleanup();}
});

test('photo-booth source never uploads or persists captured images',async()=>{
  const source=await import('node:fs/promises');
  const component=await source.readFile(new URL('../src/photo-booth.tsx',import.meta.url),'utf8');
  assert.match(component,/getUserMedia/);
  assert.match(component,/onClick=\{enableCamera\}/);
  assert.doesNotMatch(component,/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
});
