import {auraPaint} from '../scene/creature/aura.ts'
import type {Circle,Point} from '../scene/aim.ts'
import type {Board} from './layout.ts'
import type {Art} from './assets.ts'

// Reuse only the aura settings. Bounds always follow the live arena portrait.
export function auraUnderlay(b:Board,art:Art){
  const unit=art.style.unit
  const paints=new Map<number,{taunt:boolean,legend:boolean,paint:ReturnType<typeof auraPaint>}>()
  return (c:CanvasRenderingContext2D,id:number,t:number,p:Circle,pose:Point|undefined,legend:boolean,taunt:boolean)=>{
    c.save()
    c.translate(pose?.x??p.x,pose?.y??p.y)
    c.scale(p.r/173,p.r/173)
    let cached=paints.get(id)
    if(!cached||cached.taunt!==taunt||cached.legend!==legend){
      const tier=art.style.byRarity[legend?'legend':'normal']
      const paint=auraPaint(c,{...unit,...tier.taunts,...art.style.aura(legend,b.phone),legend,taunt:taunt?'active':'none'},320)
      cached={taunt,legend,paint}
      paints.set(id,cached)
    }
    cached.paint(t,id)
    c.restore()
  }
}
