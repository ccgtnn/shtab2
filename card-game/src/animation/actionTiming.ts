import {pairedIce} from '../domain/iceFx.ts'
import type {ActionFx} from '../domain/actionFx.ts'

export const extraStart=(fx:ActionFx)=>fx.extra?.at==='impact'?fx.ms:0
export const animationSpan=(fx:ActionFx)=>Math.max(fx.ms,extraStart(fx)+(fx.extra?.effect.ms??0))+400

// Recipients have already passed the rules' filters. Never sort or roll targets here.
export function volley<T>(fx:ActionFx,source:T,ids:readonly T[]){
  const spread=fx.spread
  return ids.map((to,i)=>{
    if(i&&spread?.mode==='chain'){
      return {from:ids[i-1],to,start:fx.ms+(i-1)*spread.ms,fx:{...fx,ms:spread.ms}}
    }
    return {from:source,to,start:i*(spread?.ms??0),fx}
  })
}

// Projectiles already play at contact. Instant actions defer armor and ice impacts.
export const primaryCue=(fx:ActionFx,projectile=false)=>projectile||pairedIce(fx)||fx.sound==='fracture'||fx.sound==='absorb'||fx.sound==='pierce'?fx.ms:0

// A second destruction starts dissolving the portrait immediately, without a projectile flight.
export const extraCue=(effect:ActionFx)=>effect.visual==='destroy'&&effect.sound==='destroy'?0:effect.ms
