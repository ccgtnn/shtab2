import {heat,type Kind} from '../creatures/burn/heat.ts'
import {veilEnd,veilPower} from '../animation/burnVeil.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import type {Circle} from './aim.ts'

type Art=Pick<CardArt,'flames'>
type Pen=CanvasRenderingContext2D

// Share one workshop frame per phase, even when a spell ignites both rows.
export function burnSheet(art:Art,kind:Kind=2){
  const paint=heat()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=320
  const c=canvas.getContext('2d')!
  c.setTransform(100,0,0,100,160,160)
  let frame=-1
  return (target:Pen,t:number,power:number)=>{
    const index=Math.floor(t*30)
    if(frame!==index){
      frame=index
      c.clearRect(-1.6,-1.6,3.2,3.2)
      paint(c,kind,t,power,art.flames().trail)
    }
    target.drawImage(canvas,-1.6,-1.6,3.2,3.2)
  }
}

// A cast may ignite both rows. Reuse the same frame for all simultaneous targets.
const sheets=new WeakMap<Art,Map<Kind,ReturnType<typeof burnSheet>>>()
export function burnAction(c:Pen,art:Art,b:Circle,variant:string|undefined,progress:number){
  const kind=variant==='embers'?0:variant==='crown'?1:2
  if(!sheets.has(art))sheets.set(art,new Map())
  const map=sheets.get(art)!
  if(!map.has(kind))map.set(kind,burnSheet(art,kind))
  const r=b.r*136/173,time=progress*veilEnd
  c.translate(b.x,b.y)
  c.scale(r,r)
  c.globalAlpha*=Math.min(1,progress*8,(1-progress)*5)
  map.get(kind)!(c,time,veilPower(time))
}
