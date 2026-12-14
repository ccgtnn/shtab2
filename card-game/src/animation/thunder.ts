import type {Circle,Point} from '../scene/aim.ts'
import {spells,type Strike} from './magic.ts'
import {clamp} from './death.ts'

export const introMs=270
export type Storm={power:number,source:number,spell?:Strike,count?:number}
export type Echo={
  a:Circle,b:Circle,end:Point,index:number,power:number,seed:number,
  spell?:Strike,count?:number,neighbors:number[],age:number,fresh:boolean,width:number,height:number
}
export const lifetime=(index:number,spell?:Strike)=>spell?spells[spell].tail:index===4?450:260
export const reveal=(elapsed:number,dash:number)=>clamp(1-(dash-elapsed)/Math.min(60,dash))
// A coalesced frame must still present the newest contact once, without extending its lifetime.
export function peak({age,fresh}:Pick<Echo,'age'|'fresh'>){
  return fresh?1:(1-clamp((age-42)/75))**2
}

// Normalized along/across coordinates. Interpolate between patterns on the game clock.
export function filament(seed:number,index:number,ms:number,i:number){
  if(i===0||i===12)return 0
  const phase=ms/48,k=Math.floor(phase),u=phase-k
  const noise=(n:number)=>Math.sin(seed*71+index*43+i*123.45+n*17.1)*.65+
    Math.cos(seed*11+i*23.71+index*63+n*4.7)*.35
  return noise(k)+(noise(k+1)-noise(k))*u*u*(3-2*u)
}
