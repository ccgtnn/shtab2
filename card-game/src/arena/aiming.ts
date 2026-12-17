import {approach,arrow,Bend,defaults,directionAt,frontNormal,type Circle,type Point,type Settings} from '../scene/aim.ts'
import type {Options} from './options.ts'

import type {Intent} from './targets.ts'
export type {Intent}
export const styles=['classic','arc','segments','energy'] as const
export const labels=['Классическая','Дуговая','Сегменты','Энергия']
export function marker(intent:Intent){
  return intent==='attack'?'target':intent
}
export function settings(o:Options,phone:boolean,intent:Intent):Settings{
  const scale=o.aimScale/100*(phone?.73:1)
  return {...defaults,style:styles[intent==='attack'?o.attackStyle:o.spellStyle],
    palette:intent==='beneficial'?'emerald':'scarlet',particles:!!o.aimParticles,
    width:7*scale,head:24*scale,glow:o.aimGlow/100,speed:o.aimSpeed/100,elasticity:o.aimBend}
}

// A new lock must never inherit the previous target's approach direction.
export class AimPath {
  private bend=new Bend()
  private normal?:Point
  private direction?:Point
  private last?:number
  reset(){
    this.normal=this.direction=this.last=undefined
    this.bend.reset()
  }
  sample(from:Circle,p:Point,to:Circle|undefined,id:number|undefined,s:Settings,w:number,h:number,dt:number){
    if(this.last!==id){this.reset();this.last=id}
    this.bend.advance(dt,s.elasticity)
    if(!to||s.style==='classic')return arrow(from,to??p,s,w,h,this.bend)
    this.direction=directionAt(to,from,p,this.direction)
    this.normal=frontNormal(from,to,this.direction,this.normal)
    return approach(from,to,this.normal,s,w,h,this.bend)
  }
}

// The red band includes gaps between slots, but never the rival hero.
export function rowBand(row:Circle[],width:number){
  if(!row.length)return
  const pad=row[0].r*.24
  const left=Math.max(1,Math.min(...row.map(a=>a.x-a.r))-pad)
  const right=Math.min(width-1,Math.max(...row.map(a=>a.x+a.r))+pad)
  const top=Math.min(...row.map(a=>a.y-a.r))-pad
  const bottom=Math.max(...row.map(a=>a.y+a.r))+pad
  return {left,right,top,bottom}
}
export function overRow(band:ReturnType<typeof rowBand>,hero:Circle,p:Point){
  return !!band&&p.x>=band.left&&p.x<=band.right&&p.y>=band.top&&p.y<=band.bottom&&
    Math.hypot(p.x-hero.x,p.y-hero.y)>hero.r
}
