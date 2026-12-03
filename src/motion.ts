export function ambientMotion(elapsed:number,reduced:boolean){
  return reduced?{rotation:0,pinY:2.7,ringScale:1}:{rotation:elapsed,pinY:2.7+Math.sin(elapsed*2)*.15,ringScale:1+Math.sin(elapsed*2)*.08};
}
