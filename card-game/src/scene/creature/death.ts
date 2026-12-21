import type {FatalEffect} from '../../animation/fatalEffect.ts'
import {dissolve} from './dissolve.ts'
import {splinters} from './splinters.ts'
import {cutFrame,deathEffect,type Fragments} from '../matchDeath.ts'
import type {Style} from '../../animation/reaction.ts'
import type {surface} from './render.ts'

// Only the face and rim fracture. The live overlays fade before separation.
export function demise(layer:ReturnType<typeof surface>,style:Style,power:number,effect?:FatalEffect){
  const base=document.createElement('canvas')
  base.width=base.height=896
  const pen=base.getContext('2d')!
  pen.setTransform(2,0,0,2,448,448)
  layer.base(pen)
  const fracture=effect==='ice'||effect==='storm'
  if(fracture){
    pen.save()
    pen.globalCompositeOperation='source-atop'
    pen.globalAlpha=Math.min(.55,power/245)
    pen.fillStyle=effect==='ice'?'#5adfff':'#8546fb'
    pen.fillRect(-224,-224,448,448)
    pen.restore()
  }
  const melting=effect==='fire'||effect==='poison'
  let pieces:Fragments|undefined
  const live=document.createElement('canvas')
  live.width=live.height=448
  const overlay=live.getContext('2d')!
  overlay.translate(224,224)
  const art={base,live,fragments:()=>pieces??=cutFrame(base,style==='B')}
  return (c:CanvasRenderingContext2D,t:number,phase:number,slot:number)=>{
    if(t<(melting?.12:.2)){
      overlay.clearRect(-224,-224,448,448)
      overlay.save()
      layer(overlay,phase,slot)
      overlay.restore()
    }
    if(t>=1)return
    c.save()
    if(melting){
      if(t<.12)c.drawImage(live,-224,-224)
      else dissolve(c,overlay,base,(t-.12)/.88,effect==='poison',power/100)
    }else{
      deathEffect(c,art,style,t,power/100,fracture?0:Math.round(24*power/100))
      if(fracture)splinters(c,t,effect==='ice',power/100)
    }
    c.restore()
    layer.pulse?.(c,t)
  }
}
