import {pairedVoice,type DeathFx} from '../domain/combatFx.ts'
import type {Style} from './reaction.ts'

export function deathPlan(fx:DeathFx|undefined,fallback:Style,destroy=false){
  const visual=fx?.visual??fallback
  const sound=fx?.sound??(visual!=='off'&&(fx?.visual||destroy)?pairedVoice(visual):'off')
  return {visual,sound}
}
