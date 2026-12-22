const timings={
  stab:540,phase:630,dance:820,shadow:740,scroll:690,echo:950
}
export type Blade=keyof typeof timings
export function bladeTime(kind:Blade,age:number){
  return Math.max(0,Math.min(1,age/timings[kind]))
}
export function flight(t:number,start:{x:number,y:number},end:{x:number,y:number},r:number){
  const u=t*t*(3-2*t),bend=Math.sin(Math.PI*u)
  return {x:start.x+(end.x-start.x)*u+r*bend,y:start.y+(end.y-start.y)*u-r*.72*bend}
}
export function echoPose(t:number,i:number,count:number){
  const a=-Math.PI/2+(i-(count-1)/2)*Math.PI*2/Math.max(4,count)
  const u=Math.min(1,Math.max(0,(t-.24-.24*i/count)/.48))
  const reach=(1-u*u)*1.68
  return {x:Math.cos(a)*reach,y:Math.sin(a)*reach*.77,alpha:Math.min(1,t*8)*(1-u**4)}
}
