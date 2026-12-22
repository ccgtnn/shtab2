const timings={
  stab:620,phase:680,dance:960,shadow:780,scroll:960,echo:1080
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
  const mirror=i%2===1,side=mirror?1:-1
  const rows=Math.ceil(count/2)
  const lane=rows===1?-.67:2*Math.floor(i/2)/(rows-1)-1
  const lag=i/count
  const u=ease((t-.29-.23*lag)/.44)
  const reach=(1-u)*(1.51+.55*(1-ease(t*4)))
  const x=side*reach*(1-.19*lane*lane)
  const y=reach*(lane*.72+.15*Math.sin(t*8+i))-.15*Math.sin(12*t+i)
  return {x,y,mirror,lean:-lane,alpha:ease((t-lag*.16)*7)*(1-u*u)}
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
  const angle=-1.08+i*Math.PI-5.96*(t+.052*Math.sin(2*Math.PI*t))
  const depth=Math.sin(angle)
  return {x:1.94*Math.cos(angle),y:1.29*depth,angle,scale:1+depth*.14,behind:depth<0}
}
export function scrollPose(t:number,i:number){
  const side=i%2?1:-1,lower=i>1
  const u=unroll(t)
  return {x:side*(lower?1.46:1.18)*u,y:(lower?.77:-1.09)*u,side,lower,
    angle:side*((lower?2.24:.35)+.1*Math.sin(6*t+i))}
}
// Evaluate drag and gravity analytically so skipped frames never change the burst.
export function grain(i:number,t:number){
  const a=i*2.39996,u=clamp((t-(i%6)*.014)*(1.08+.045*(i%11)))
  const d=(.35+.12*(i%15))*(1-Math.exp(-4*u))
  return {x:d*Math.cos(a),y:d*Math.sin(a)+u*u*.91,
    light:(1-u)*(.72+.28*Math.cos(i+u*16)),angle:a+u*2.8}
}
