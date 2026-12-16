import {lowerMarks} from './markLayout.ts'
import {badgeOffset} from '../layout.ts'
import type {Badge,Stats} from '../statLayout.ts'

export type Shape='circle'|'oval'|'card'
export type Geometry={shape:Shape,ratio:number,frame:'A'|'B'|'C'|'D',thickness:number}
export type Numbers=Stats & {style:'A'|'B'|'C',hx:number,hy:number,tx:number,ty:number}

export function geometry(s:Geometry){
  const ry=136
  const rx=ry*(s.shape==='circle'?1:s.ratio/100)
  const width=({A:9,B:7,C:16,D:12})[s.frame]*s.thickness/100
  return {rx,ry,width,card:s.shape==='card'}
}

// Same pivot and 320-unit coordinates as arenaPortrait. Offsets translate, never mirror.
export function layout(s:Geometry & Numbers){
  const {rx}=geometry(s)
  const classic=s.style==='A'
  const r=(classic?53.5:39)*s.icons/100
  const pos=classic?badgeOffset(s.icons/100):{x:96,y:107}
  const dx=pos.x*rx/136
  const y=pos.y+s.y
  const hp:Badge={kind:'hp',x:s.x+dx+s.hx,y:y+s.hy,w:r,h:r,value:s.hp}
  const list:Badge[]=[{kind:'attack',x:s.x-dx+s.tx,y:y+s.ty,w:r,h:r,value:s.attack},hp]
  if(s.armor){
    const h=34*s.shield/100
    const w=h*(s.armor>=100?1.22:1)
    list.push({kind:'armor',x:hp.x+14+s.ax,y:hp.y-r-h-6+s.ay,w,h,value:s.armor})
  }
  return list
}

export type Guard={taunt:'none'|'active'|'suppressed',tauntStyle:'T1'|'T2'|'T3'|'A'|'B'|'C'|'D'|'E'|'F',guardWidth:number,guardHeight:number,ghost:number}
export function guardScale(s:Geometry & Guard){
  return {x:(geometry(s).rx+54)/190*s.guardWidth/100,y:s.guardHeight/100}
}

export function extent(s:Geometry & Numbers & Guard & Parameters<typeof lowerMarks>[0] & {state?:string,readyY?:number,divine?:boolean,divineSize?:number,divineMotion?:string,divineDepth?:number}){
  const {rx,ry,width}=geometry(s)
  // Reserve the same headroom before and after toggling rarity.
  const scale=guardScale(s)
  const reach=s.taunt==='none'?0:Math.max(210*scale.x,220*scale.y)
  const pulse=s.divineMotion==='pulse'?1+.085*(s.divineDepth??0)/100:1
  const sphere=s.divine?Math.ceil(1.56*(s.divineSize??100)*pulse)+4:0
  const stats=layout(s)
  const row=lowerMarks(s,rx,s.shape==='card',stats)
  const arrow=s.state==='ready'?173+(s.readyY??0):0
  return Math.max(170,arrow,...row.map(p=>p.y+p.r),sphere,reach,rx+width/2,ry+Math.max(width/2,s.frame==='C'?18:0),
    ...stats.flatMap(b=>[Math.abs(b.x)+b.w+2,Math.abs(b.y)+b.h+2]))
}
