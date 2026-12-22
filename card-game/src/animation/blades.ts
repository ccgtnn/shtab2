const timings={
  stab:540,phase:630,dance:920,shadow:760,scroll:870,echo:1040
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
  const base=-Math.PI/2+(i-(count-1)/2)*Math.PI*2/Math.max(4,count)
  const lag=i/count
  const u=clamp((t-.23-.23*lag)/.49)
  const a=base+.55-1.62*t-.47*u*u
  const reach=(1-u*u)*(1.64+.22*Math.sin(i*4.3)+.54*(1-ease(t*4)))
  return {x:Math.cos(a)*reach,y:Math.sin(a)*reach*.81,mirror:Math.cos(base+.15)>0,
    alpha:ease((t-lag*.16)*7)*(1-u**4)}
}

export const clamp=(t:number)=>Math.min(1,Math.max(0,t))
export function ease(t:number){
  const u=clamp(t)
  return u*u*(3-2*u)
}
export function unroll(t:number){
  return ease(t/.31)*ease((1-t)/.28)
}
export function orbit(t:number,i:number){
  const angle=-.79+i*Math.PI+6.7*(t+.07*Math.sin(2*Math.PI*t))
  const depth=Math.sin(angle)
  const radius=1.32+.29*Math.sin(t*Math.PI)-.55*ease((t-.76)/.24)
  return {x:radius*Math.cos(angle),y:radius*.78*depth,angle,scale:1+depth*.22}
}
// Evaluate drag and gravity analytically so skipped frames never change the burst.
export function grain(i:number,t:number){
  const a=i*2.39996,u=clamp((t-(i%6)*.014)*(1.08+.045*(i%11)))
  const d=(.35+.12*(i%15))*(1-Math.exp(-4*u))
  return {x:d*Math.cos(a),y:d*Math.sin(a)+u*u*.91,
    light:(1-u)*(.72+.28*Math.cos(i+u*16)),angle:a+u*2.8}
}
