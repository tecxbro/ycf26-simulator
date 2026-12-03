const PRINT_WIDTH=960;
const PRINT_HEIGHT=1280;
export const PRINT_FILENAME='yc-demo-day-f26-print.png';

export function renderDemoDayPrint(video?:HTMLVideoElement){
  const canvas=document.createElement('canvas');canvas.width=PRINT_WIDTH;canvas.height=PRINT_HEIGHT;
  const context=canvas.getContext('2d');
  if(!context)throw new Error('A local canvas is unavailable.');
  context.fillStyle='#f3ebd5';context.fillRect(0,0,PRINT_WIDTH,PRINT_HEIGHT);
  context.strokeStyle='#355447';context.lineWidth=5;context.strokeRect(22,22,PRINT_WIDTH-44,PRINT_HEIGHT-44);
  const photo={x:66,y:66,w:828,h:820};
  context.fillStyle='#344f42';context.fillRect(photo.x,photo.y,photo.w,photo.h);
  if(video){
    if(video.readyState<2||!video.videoWidth||!video.videoHeight)throw new Error('The camera is not ready yet.');
    const scale=Math.max(photo.w/video.videoWidth,photo.h/video.videoHeight);
    const cropWidth=photo.w/scale,cropHeight=photo.h/scale;
    const cropX=(video.videoWidth-cropWidth)/2,cropY=(video.videoHeight-cropHeight)/2;
    context.save();context.beginPath();context.rect(photo.x,photo.y,photo.w,photo.h);context.clip();
    context.translate(photo.x+photo.w,0);context.scale(-1,1);
    context.drawImage(video,cropX,cropY,cropWidth,cropHeight,0,photo.y,photo.w,photo.h);context.restore();
  }else drawIllustration(context,photo);
  context.strokeStyle='#d6b778';context.lineWidth=4;context.strokeRect(photo.x,photo.y,photo.w,photo.h);
  context.textAlign='left';context.fillStyle='#748369';context.font='700 18px Arial';context.fillText('YC F26 SIMULATOR  /  20TH STREET',66,944);
  context.fillStyle='#304b3e';context.font='700 58px Georgia, serif';context.fillText('YC DEMO DAY',66,1018);
  context.fillStyle='#ad5e3c';context.font='700 20px Arial';context.fillText('FALL 2026  ·  BUILT ON BIG IDEAS',66,1062);
  context.fillStyle='#778271';context.font='14px Arial';context.fillText('UNOFFICIAL KEEPSAKE  ·  CREATED ON THIS DEVICE',66,1178);
  context.textAlign='right';context.fillStyle='#ad5e3c';context.font='700 16px Arial';context.fillText('F26',894,1178);
  return canvas;
}

function drawIllustration(context:CanvasRenderingContext2D,frame:{x:number;y:number;w:number;h:number}){
  context.fillStyle='#74886b';context.fillRect(frame.x,frame.y,frame.w,frame.h);
  context.fillStyle='#e8b96f';context.beginPath();context.arc(frame.x+frame.w*.72,frame.y+frame.h*.24,122,0,Math.PI*2);context.fill();
  context.fillStyle='#d8dec1';context.beginPath();context.moveTo(frame.x,frame.y+frame.h*.74);context.lineTo(frame.x+frame.w*.3,frame.y+frame.h*.55);context.lineTo(frame.x+frame.w*.58,frame.y+frame.h*.76);context.lineTo(frame.x+frame.w,frame.y+frame.h*.48);context.lineTo(frame.x+frame.w,frame.y+frame.h);context.lineTo(frame.x,frame.y+frame.h);context.closePath();context.fill();
  const cameraX=frame.x+frame.w*.5,cameraY=frame.y+frame.h*.64;
  context.fillStyle='#e7dfc8';context.fillRect(cameraX-150,cameraY-84,300,184);
  context.fillStyle='#bb6342';context.fillRect(cameraX-115,cameraY-115,116,44);
  context.fillStyle='#314b40';context.beginPath();context.arc(cameraX+12,cameraY+4,73,0,Math.PI*2);context.fill();
  context.fillStyle='#d9b875';context.beginPath();context.arc(cameraX+12,cameraY+4,47,0,Math.PI*2);context.fill();
  context.fillStyle='#314b40';context.beginPath();context.arc(cameraX+12,cameraY+4,28,0,Math.PI*2);context.fill();
  context.textAlign='center';context.fillStyle='#314b40';context.font='700 25px Arial';context.fillText('NO CAMERA? NO PROBLEM.',frame.x+frame.w/2,frame.y+frame.h*.91);
}
