import type {Card} from '../domain/cards.ts'
import type {DeathFx} from '../domain/combatFx.ts'
import type {Hit} from './arena.ts'
import type {Style} from './reaction.ts'
import {presets} from './presets.ts'

export function strikeWeight(card:Card|undefined,index:number){
  const key=card?.profile?.strikeFx?.visual
  return key&&key!=='off'?presets[key]:[presets.light,presets.medium,presets.heavy][index]
}
export function strikeSound(hit:Hit,card?:Card){
  if(hit.pulse||hit.direct?.block)return hit.material
  return card?.profile?.strikeFx?.sound??hit.material
}
const voice={A:'break',B:'mist',C:'burn'} as const
export function deathPlan(fx:DeathFx|undefined,fallback:Style,destroy=false){
  const visual=fx?.visual??fallback
  const sound=fx?.sound??(visual!=='off'&&(fx?.visual||destroy)?voice[visual]:'off')
  return {visual,sound}
}
