import type {Circle,Point} from '../scene/aim.ts'
import {fireTiming} from './firePath.ts'
import {clamp} from './death.ts'
import {smooth} from './summon.ts'

export function meteorFrame(charge:number,flight:number,age:number){
  const timing=fireTiming.meteor
  const approach=clamp((charge+flight)/(timing.charge+timing.flight))
  const u=clamp(age/timing.tail)
  return {approach,u,shade:approach*(1-smooth(u*2)),fade:(1-u)**2,
    blast:age<0?0:1-smooth(age/330),radius:1-(1-u)**4}
}

// Work in sky coordinates. Only the canvas pass reflects them back.
export function stormView(hero:Circle,row:Circle[],h:number){
  const flip=hero.y>h/2
  const mirror=(p:Circle)=>({...p,y:h-p.y})
  return {flip,hero:flip?mirror(hero):hero,row:flip?row.map(mirror):row}
}
export function iceFront(a:Point,b:Circle,t:number){
  if(t>=1)return {x:b.x,y:b.y+Math.sign(b.y-a.y)*b.r*3.6*(t-1)}
  const u=clamp((t-.18)/.82)
  return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}
}
export function conductor(k:number,reach:number,seed:number,ms:number){
  const along=k*reach
  if(k===0||k===1||!reach)return {along,across:0}
  const phase=ms/54,n=Math.floor(phase),u=smooth(phase-n)
  const wave=(i:number)=>Math.sin(seed*37+k*85+i*13)*.38+Math.sin(seed*19+k*23-i*7)*.62
  return {along,across:reach*Math.sin(k*Math.PI)*(wave(n)*(1-u)+wave(n+1)*u)}
}
