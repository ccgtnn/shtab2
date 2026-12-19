import {cutFrame,deathEffect,type Fragments} from '../matchDeath.ts'
import type {Style} from '../../animation/reaction.ts'
import type {surface} from './render.ts'

// Only the face and rim fracture. The live overlays fade before separation.
export function demise(layer:ReturnType<typeof surface>,style:Style,power:number,pulse=true){
  const base=document.createElement('canvas')
  base.width=base.height=896
  const pen=base.getContext('2d')!
  pen.setTransform(2,0,0,2,448,448)
  layer.base(pen)
  let pieces:Fragments|undefined
  const live=document.createElement('canvas')
  live.width=live.height=448
  const overlay=live.getContext('2d')!
  overlay.translate(224,224)
  const art={base,live,fragments:()=>pieces??=cutFrame(base,style==='B')}
  return (c:CanvasRenderingContext2D,t:number,phase:number,slot:number)=>{
    if(t<.2){
      overlay.clearRect(-224,-224,448,448)
      overlay.save()
      layer(overlay,phase,slot)
      overlay.restore()
    }
    if(t>=1)return
    c.save()
    deathEffect(c,art,style,t,power/100,Math.round(24*power/100))
    c.restore()
    if(pulse)layer.pulse?.(c,t)
  }
}
