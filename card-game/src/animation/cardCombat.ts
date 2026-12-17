import type {DeathFx} from '../domain/combatFx.ts'
import type {Style} from './reaction.ts'

const voice={A:'break',B:'mist',C:'burn'} as const
export function deathPlan(fx:DeathFx|undefined,fallback:Style,destroy=false){
  const visual=fx?.visual??fallback
  const sound=fx?.sound??(visual!=='off'&&(fx?.visual||destroy)?voice[visual]:'off')
  return {visual,sound}
}
