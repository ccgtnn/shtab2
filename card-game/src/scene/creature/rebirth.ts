import {lightTexture} from '../lightTexture.ts'
import {rebirthFire,type FlameArt} from '../rebirthFire.ts'
import {fade} from '../../summon/stage.ts'
import type {surface} from './render.ts'

type Layer=ReturnType<typeof surface>
type Pen=CanvasRenderingContext2D

// Prepare the two shared light layers only once per workshop, on first use.
export function flameArt(images:Map<string,HTMLImageElement>){
  let fx:FlameArt|undefined
  return ()=>fx??={
    trail:lightTexture(images.get('fire-trail')!,true),
    burst:lightTexture(images.get('fire-burst')!)
  }
}

export function returnPortrait(layer:Layer,fx:FlameArt){
  return (c:Pen,t:number,phase:number,slot:number)=>{
    const reveal=fade(t,.67,.92)
    rebirthFire(c,fx,88,.21+t*.79,.78,rise=>{
      c.save()
      const scale=.38+.62*rise
      c.translate(0,74*(1-rise))
      c.scale(scale,scale)
      c.globalAlpha=rise
      if(reveal<1)layer.base(c)
      if(reveal>0){
        c.globalAlpha=reveal
        layer(c,phase,slot)
      }
      c.restore()
    })
  }
}
