import {useEffect,useRef,useState} from 'react';
import {PRINT_FILENAME,renderDemoDayPrint} from './photo-print';
type Permission='idle'|'requesting'|'live'|'denied';
type PrintKind='photo'|'illustration';

export function PhotoBooth(){
  const video=useRef<HTMLVideoElement>(null),streamRef=useRef<MediaStream|null>(null),previewRef=useRef<string|null>(null),mounted=useRef(true);
  const [stream,setStream]=useState<MediaStream|null>(null),[permission,setPermission]=useState<Permission>('idle'),[videoReady,setVideoReady]=useState(false),[printUrl,setPrintUrl]=useState<string|null>(null),[printKind,setPrintKind]=useState<PrintKind|null>(null),[busy,setBusy]=useState(false),[permissionMessage,setPermissionMessage]=useState(''),[printMessage,setPrintMessage]=useState('');
  function stopStream(){const active=streamRef.current;if(!active)return;streamRef.current=null;active.getTracks().forEach(track=>track.stop());}
  function hasCurrentFrame(element:HTMLVideoElement|null){return !!element&&element.readyState>=2&&element.videoWidth>0&&element.videoHeight>0;}
  function refreshVideoReady(){setVideoReady(hasCurrentFrame(video.current));}
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stopStream();if(previewRef.current){URL.revokeObjectURL(previewRef.current);previewRef.current=null;}};},[]);
  useEffect(()=>{if(!stream||!video.current)return;const element=video.current;element.srcObject=stream;void element.play().catch(()=>{});return()=>{element.srcObject=null;stopStream();};},[stream]);
  async function enableCamera(){
    if(permission==='requesting'||streamRef.current)return;
    setPermissionMessage('');setPrintMessage('');setPermission('requesting');
    try{
      const devices=navigator.mediaDevices;
      if(!devices?.getUserMedia)throw new Error('Camera access is unavailable.');
      const next=await devices.getUserMedia({video:{facingMode:'user'},audio:false});
      if(!mounted.current){next.getTracks().forEach(track=>track.stop());return;}
      streamRef.current=next;setVideoReady(false);setStream(next);setPermission('live');
    }catch{
      if(mounted.current){setPermission('denied');setPermissionMessage('Camera access was denied or is unavailable. No photo was taken; you can still make an illustrated print.');}
    }
  }
  function turnCameraOff(){stopStream();setStream(null);setVideoReady(false);setPermission('idle');}
  async function makePrint(source:HTMLVideoElement|undefined,kind:PrintKind){
    setBusy(true);setPrintMessage('');
    try{
      if(kind==='photo'&&(!source||!hasCurrentFrame(source)))throw new Error('The camera has no current frame.');
      const canvas=renderDemoDayPrint(source);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('The print could not be encoded.')),'image/png'));
      if(!mounted.current)return;
      const url=URL.createObjectURL(blob);
      if(previewRef.current)URL.revokeObjectURL(previewRef.current);
      previewRef.current=url;setPrintUrl(url);setPrintKind(kind);
    }catch{
      if(mounted.current)setPrintMessage('The print could not be created here. Any camera image remains only on this device.');
    }finally{if(mounted.current)setBusy(false);}
  }
  function takePhoto(){const current=video.current;if(!current||!hasCurrentFrame(current)){setVideoReady(false);setPrintMessage('The camera frame is not ready yet. Keep the booth open for a moment, then try again.');return;}void makePrint(current,'photo');}
  function downloadPrint(){if(!printUrl)return;const link=document.createElement('a');link.href=printUrl;link.download=PRINT_FILENAME;document.body.append(link);link.click();link.remove();}
  return <div className="photobooth">
    <section className="photobooth-info" aria-label="Photo booth settings">
      <span className="photobooth-kicker">ONE FRAME / FALL 2026</span>
      <h2>Make a moment<br/><em>worth keeping.</em></h2>
      <p className="photobooth-intro">A little retro portrait from 20th Street, finished as a YC Demo Day print.</p>
      <p className="photobooth-privacy">Your camera stays off until you choose to turn it on. The photo and print are made in this browser, never uploaded, and not saved after you leave.</p>
      <div className="photobooth-status" role="status" aria-live="polite">{permission==='requesting'?'Waiting for camera permission…':permission==='live'?'Camera on · this browser only':permission==='denied'?permissionMessage:'Camera off · ready when you are'}</div>
      {printMessage&&<p className="photobooth-error" role="alert">{printMessage}</p>}
      <div className="photobooth-actions">
        {permission!=='live'&&<button className="photobooth-button photobooth-button-primary" onClick={enableCamera} disabled={permission==='requesting'}>{permission==='requesting'?'Opening camera…':permission==='denied'?'Try camera again':'Turn on camera'}</button>}
        {permission==='live'&&<button className="photobooth-button photobooth-button-secondary" onClick={turnCameraOff}>Turn camera off</button>}
        <button className="photobooth-button photobooth-button-secondary" onClick={()=>void makePrint(undefined,'illustration')} disabled={busy}>{busy?'Making your print…':'Create a no-camera print'}</button>
      </div>
      {permission==='live'&&<p className="photobooth-live-note">Your live preview stays on only while this booth is open. Turn the camera off whenever you like.</p>}
    </section>
    <section className="photobooth-output" aria-label="Camera and print preview">
      <div className="photobooth-window">
        {permission==='live'&&<video ref={video} className={printUrl?'photobooth-video-held':''} autoPlay playsInline muted aria-label="Live camera preview, visible only after camera permission" onLoadedMetadata={refreshVideoReady} onLoadedData={refreshVideoReady} onCanPlay={refreshVideoReady} onWaiting={()=>setVideoReady(false)} onStalled={()=>setVideoReady(false)}/>}
        {printUrl?<figure className="photobooth-print"><img src={printUrl} alt={printKind==='photo'?'YC Demo Day photo print created locally':'Illustrated YC Demo Day print with no photo'}/><figcaption>{printKind==='photo'?'YOUR 20TH STREET PORTRAIT':'THE NO-CAMERA EDITION'}</figcaption></figure>:permission==='live'?null:<div className="photobooth-sample" aria-hidden="true"><span className="sample-sun"/><span className="sample-mountain sample-mountain-back"/><span className="sample-mountain sample-mountain-front"/><span className="sample-camera"><i/></span><span className="sample-caption">A KEEPSAKE, NOT AN UPLOAD</span></div>}
        {permission==='live'&&!printUrl&&<span className="photobooth-live-badge"><i/> LIVE PREVIEW</span>}
      </div>
      <div className="photobooth-output-footer"><span>FRAME 01</span><span>20TH STREET · SAN FRANCISCO</span></div>
      {printUrl&&<div className="photobooth-downloads"><button className="photobooth-button photobooth-button-primary" onClick={downloadPrint}>Download print <span>↓</span></button><button className="photobooth-button photobooth-button-secondary" onClick={()=>{setPrintUrl(null);setPrintKind(null);}}>Take another</button></div>}
      {permission==='live'&&!videoReady&&!printUrl&&<p className="photobooth-ready-note">Finding the light… your camera image never leaves this device.</p>}
      {permission==='live'&&videoReady&&!printUrl&&<button className="photobooth-button photobooth-button-primary photobooth-capture" onClick={takePhoto} disabled={busy}>{busy?'Developing…':'Take the picture'}<span>✦</span></button>}
    </section>
  </div>;
}
