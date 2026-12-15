import {shards,fragment,clamp} from '../animation/death.ts'
import {smooth} from '../animation/summon.ts'
import {particleLimit} from '../animation/heroChange.ts'
// Integer scrambling keeps seed generation independent of browser math libraries.
function noise(i:number){
  const x=Math.imul(i+1,0x9e3779b1)
  return (Math.imul(x^(x>>>16),0x85ebca6b)>>>0)/4294967296
}

// Portrait coordinates. The far ends extend through the outermost frame ornaments.
export const sectors=shards.map(({vertices,dx,dy},i)=>{
  const points=[]
  for(let j=0;j<vertices.length;j+=2){
    const scale=j>=4&&j<=8?215:136
    points.push({x:vertices[j]*scale,y:vertices[j+1]*scale})
  }
  return {points,x:dx*78,y:dy*78,delay:noise(i+9)*.12}
})
export function trajectory(i:number,t:number,voidPull:boolean){
  const {x,y,delay}=sectors[i]
  if(!voidPull){
    const f=fragment(i,t)
    return {x:x+f.x*122,y:y+f.y*122,turn:f.angle,scale:1,alpha:f.alpha}
  }
  const u=clamp((t-delay)/.86)
  const a=smooth(u)*5.8,d=1-smooth(u)
  return {x:(x*Math.cos(a)-y*Math.sin(a))*d,y:(x*Math.sin(a)+y*Math.cos(a))*d,
    turn:a+u*u*2,scale:1-u*u,alpha:1-smooth((u-.7)/.3)}
}
export const dust=Array.from({length:particleLimit},(_,i)=>({
  angle:i*2.39996,size:1+noise(i+37)*3,seed:noise(i+54),depth:noise(i+139),
}))

// Exact tiles in the cached 448-unit layer, distributed along a noisy diagonal.
export const flakes=Array.from({length:24*24},(_,i)=>{
  const x=(i%24-12)*16,y=(Math.floor(i/24)-12)*16
  return {x,y,seed:noise(i+43),start:clamp(.17+(y-x*.42)/850+noise(i+72)*.22)}
}).filter(({x,y})=>Math.hypot(x+8,y+8)<190)

export function drift(tile:typeof flakes[number],t:number){
  const u=clamp((t-tile.start)/.34)
  return {x:tile.x+u*(45+tile.seed*91)+Math.sin(6*u)*12,
    y:tile.y-u*(107+tile.seed*72),scale:(1-u)**1.5}
}

// Keep the fully assembled crown above even a 150% quest badge.
// The portrait settles first and returns only after the jewels fade.
export function crownLayout(t:number,power:number){
  const lift=smooth(t/.12)*smooth((1-t)/.12)*(power>0?1:0)
  return {y:38*lift,scale:1-.16*lift,origin:-163,
    show:smooth((t-.12)/.15)*smooth((.88-t)/.14)}
}
export function crownPiece(i:number,t:number){
  const u=smooth((t-.12-.035*Math.abs(i))/.31)
  return {x:i*(24+33*(1-u)),y:-26*(1-u)+Math.abs(i)*4,
    scale:.84*(.32+.68*u),angle:i*.16,height:i===0?39:29}
}
