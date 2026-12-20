import {sphereMotion} from './sphere.ts'
import {divine} from '../states/divine.ts'
import {stamp} from '../states/shared.ts'
import {stateActionPhase} from '../states/model.ts'
import {freeze} from '../states/freeze.ts'
import {barrier} from '../states/barrier.ts'
import {bindings,strip} from './silence.ts'
import type {LayerFx} from '../../domain/actionFx.ts'
import type {Settings} from '../../creatures/settings.ts'
import type {Style} from '../states/model.ts'

type Pen=CanvasRenderingContext2D
let links:HTMLCanvasElement|undefined

// The link texture is common. Each layer binds its own dimensions and motion.
export function stateAction(unit:Settings,fx:LayerFx,hero:boolean,fallback:Style){
  if(fx.visual==='silence'){
    const silence=(fx.variant??fallback) as Style
    const paint=bindings({...unit,silence},links??=strip(2))
    return (c:Pen,time:number)=>{
      const t=time*1000/(fx.ms+400)
      c.globalAlpha*=Math.min(1,t*5,(1-t)*4)
      paint(c,time,0)
    }
  }
  if(fx.visual==='shield'){
    const shell=divine[(fx.variant??unit.divineStyle) as typeof unit.divineStyle]
    const layer=stamp(shell)
    const size=(hero?136/.89:173)*unit.divineSize/10000
    return (c:Pen,time:number)=>{
      const elapsed=time*1000,t=elapsed/(fx.ms+400)
      const {level,burst}=fx.shatter?stateActionPhase(elapsed,fx.ms):{level:Math.min(1,t*4,(1-t)*4),burst:0}
      const clock=time*unit.divineSpeed/100
      c.scale(size,size)
      c.globalAlpha*=unit.divinePower/100
      sphereMotion(c,unit,clock,level)
      shell.paint(c,layer,clock,level,burst,unit)
    }
  }
  const runes=fx.visual==='barrier'
  const effect=runes?barrier:freeze
  const power=runes?unit.barrierPower:unit.freezePower
  const speed=runes?unit.barrierSpeed:unit.freezeSpeed
  const layer=stamp(effect)
  return (c:Pen,time:number)=>{
    const {level,burst}=stateActionPhase(time*1000,fx.ms)
    c.scale(1.36*(unit.shape==='circle'?1:unit.ratio/100),1.36)
    c.globalAlpha*=power/100
    effect.paint(c,layer,time*speed/100,level,burst,unit)
  }
}
