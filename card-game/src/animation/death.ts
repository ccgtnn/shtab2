import type { Hit } from './arena.ts'
import { kick } from './motion.ts'

export const kinds=['break','burn','mist','void','rise','rift','ice','blood','storm','shadow'] as const
export type DeathKind=typeof kinds[number]
export type Choice=DeathKind|'random'

// Hash a visual seed with the stable ID. No dependence on frame order or combat RNG.
export function resolveKind(choice:Choice,seed:number,id:number):DeathKind{
  if(choice!=='random')return choice
  let h=Math.imul(seed^id,0x9e3779b1)
  h=Math.imul(h^(h>>>16),0x85ebca6b)
  return kinds[((h^(h>>>13))>>>0)%kinds.length]
}
export const accentAt:Partial<Record<DeathKind,number>>={void:.78,rise:.24,rift:.32,ice:.5,blood:.28,storm:.56,shadow:.68}
export const deathDefaults={kind:'break' as Choice,duration:620,density:100,reflow:340,inertia:65}
export type DeathSettings=typeof deathDefaults
export type Death=DeathSettings & {
  kind:DeathKind,seed:number
  id:number,x:number,y:number,r:number,angle:number,age:number
  impact?:Pick<Hit,'material'|'params'> & {dx:number,dy:number}
}
export const clamp=(x:number)=>Math.max(0,Math.min(1,x))

export function deathPose(d:Death){
  if(!d.impact)return d
  const {dx,dy,params}=d.impact
  const amount=kick(d.impact,clamp(d.age/params.recovery))
  return {x:d.x+dx*d.r*amount,y:d.y+dy*d.r*amount,angle:-(dx*.75+(dx<0?-.25:.25))*amount*.36}
}

// Irregular sectors share boundaries around an off-centre impact.
const cuts=[0,.59,1.48,2.19,3.28,3.89,4.83,5.52,2*Math.PI]
export const shards=cuts.slice(0,-1).map((a,i)=>{
  const b=cuts[i+1],mid=(a+b)/2
  const ray=(angle:number,r:number)=>[Math.cos(angle)*r,Math.sin(angle)*r]
  const vertices=[-.09,.08,...ray(a,.43),...ray(a,1.07),...ray(mid,1.07),...ray(b,1.07),...ray(b,.43)]
  return {vertices,dx:Math.cos(mid),dy:Math.sin(mid),spin:(i%2?-1:1)*(1+i%3*.66)}
})
export function fragment(i:number,t:number){
  const q=clamp((t-.16)/.84),s=shards[i]
  const d=(1-(1-q)**2)*(.58+i%4*.23)
  return {x:d*s.dx,y:d*s.dy+q*q*1.1,angle:s.spin*q,alpha:1-clamp((q-.4)/.6)}
}
export function burnLine(x:number,t:number){
  return 1.15-2.35*clamp(t/.83)+.055*Math.sin(17*x+6*t)+.035*Math.sin(39*x-9*t)
}
export function mote(i:number,t:number,kind:DeathKind){
  const seed=(i*37%53)/53
  const u=clamp((t-seed*.55)/.45)
  const a=i*2.39996
  const x=Math.cos(a)*.94,y=Math.sin(a)*.94
  const alpha=Math.sin(Math.PI*u)
  if(kind==='break')return {x:x*(.32+u*1.6),y:y*(.32+u*1.6)+u*u,alpha}
  if(kind==='burn')return {x:x*.88+.12*Math.sin(6*u+a),y:burnLine(x,seed*.55)-1.42*u,alpha}
  return {x:x*(.7+u)+.16*Math.sin(4*u+a),y:y*(.7+u*.6)-1.32*u,alpha}
}

// One dynamic vertex buffer per broken portrait. UVs stay in portrait space.
export function fracture(out:Float32Array,t:number){
  let offset=0
  shards.forEach(({vertices,dx,dy},i)=>{
    const {x,y,angle}=fragment(i,t)
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let j=0;j<vertices.length;j+=2){
      const a=vertices[j]-dx*.6,b=vertices[j+1]-dy*.6
      out[offset++]=a*c-b*s+dx*.6+x
      out[offset++]=a*s+b*c+dy*.6+y
    }
  })
}
export const cells=Array.from({length:144},(_,i)=>{
  const x=i%12,y=Math.floor(i/12)
  return {x:x/6-1,y:y/6-1,until:.1+.38*(i*47%101)/101+.36*y/11}
})
