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

export function extent(s:Geometry & Numbers){
  const {rx,ry,width}=geometry(s)
  return Math.max(rx+width/2,ry+Math.max(width/2,s.frame==='C'?18:0),
    ...layout(s).flatMap(b=>[Math.abs(b.x)+b.w+2,Math.abs(b.y)+b.h+2]))
}
