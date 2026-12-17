import type {Match} from './match.ts'
import type {LiveWind} from '../animation/wind.ts'

export function windCount(match:Match,id:number,beforeContact=false){
  const effects=match.arena.effective(id)
  if(!effects.windfury||effects.silenced)return
  if(effects.freeze||match.arena.closed||match.enemyTurn===match.arena.friendly(id))return 0
  // AttackTurn spends at launch. Keep the departing stream visible until impact.
  return match.attacks.remaining(id,effects)+(beforeContact&&match.strike?.hit.from===id?1:0)
}

export function windChange(left:number|undefined,now:number,old?:LiveWind):LiveWind|undefined{
  if(left===undefined)return
  if(old?.left===left)return old
  return {left,start:old?now:-Infinity}
}
