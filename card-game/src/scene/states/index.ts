import type {Contact} from '../../animation/shieldImpact.ts'
import {barrierImpact} from './barrierImpact.ts'
import {shieldImpact} from './shieldImpact.ts'
import {bleed} from './bleed.ts'
import {freeze} from './freeze.ts'
import {divine} from './divine.ts'
import {barrier} from './barrier.ts'
import {stamp} from './shared.ts'
import {demoPhase,bleedPhase,powerKey,type Appearance,type Demos,type State} from './model.ts'

// Keep the drop above the other states, below the token's indicators.
const order=['freeze','divine','barrier','bleed'] as const

// No hero or workshop dependencies. Prepare once when the selection changes.
type Motion={speed:number,prepare?:(c:CanvasRenderingContext2D,t:number,level:number)=>void}
export function stateLayer(s:Appearance,demos:Demos,now:number,motion:Partial<Record<State,Motion>>={}){
  const effects={bleed:bleed[s.bleedStyle],freeze,divine:divine[s.divineStyle],barrier}
  const items=order.flatMap(name=>{
    const phase=name==='bleed'?bleedPhase:demoPhase
    if(!s[powerKey(name)]||(!s[name]&&!phase(false,demos[name],now).running))return []
    const effect=effects[name]
    return [{effect,speed:motion[name]?.speed??1,prepare:motion[name]?.prepare,layer:stamp(effect),phase,enabled:s[name],power:s[powerKey(name)]/100,
      animated:name!=='bleed'||s.dropPulse,demo:demos[name]}]
  })
  if(!items.length)return
  return (c:CanvasRenderingContext2D,x:number,y:number,r:number,time:number,block?:Contact)=>{
    let playing=false
    c.save()
    c.translate(x,y)
    c.scale(r/100,r/100)
    for(const {effect,speed,prepare,layer,enabled,power,demo,phase,animated} of items){
      const {running,level,burst}=phase(enabled,demo,time)
      if(!enabled&&!running)continue
      playing||=(animated&&speed>0)||running
      c.save()
      c.globalAlpha*=power
      prepare?.(c,time*speed,level)
      if(demo?.angle!==undefined)shieldImpact(c,layer,demo.angle,burst)
      else effect.paint(c,layer,time*speed,level,burst,s)
      c.restore()
      if(effect===barrier&&block)barrierImpact(c,block,power)
    }
    c.restore()
    return playing
  }
}
