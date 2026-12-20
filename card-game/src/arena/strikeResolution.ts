import type {Arena,Hit} from '../animation/arena.ts'
import {lifeDelay} from '../animation/lifeTiming.ts'
import type {CreatureStates} from '../domain/creatureStates.ts'
import type {BattleHistory} from './history.ts'
import {drain,type Healing} from './lifesteal.ts'
import type {Strike} from './strike.ts'

type Combat={
  arena:Arena
  states:CreatureStates
  history:Pick<BattleHistory,'attack'|'heal'>
}

type Events={
  sound?:(hit:Hit,contact:boolean)=>void
  heal?:(event:Healing)=>void
  weapon:(hit:Hit,before:number)=>void
}

// Undefined means the strike is still running. Zero finishes exactly on this frame.
export function advanceStrike({arena,states,history}:Combat,strike:Strike,dt:number,
  lifeSpeed:number,events:Events):number|undefined{
  const {hit,power}=strike
  // Arena reserves HP at launch. Capture the visible values before contact or poison.
  const fromHP=arena.shown[hit.from],toHP=arena.shown[hit.to]
  const arrival=hit.times.contact+lifeDelay(lifeSpeed)
  for(const contact of arena.advance(dt,h=>events.sound?.(h,false))){
    events.sound?.(contact,true)
    history.attack(hit,power,arena.enemyHero)
    if(hit.from===arena.ownHero)events.weapon(contact,toHP)
    drain(arena,states,contact,fromHP,toHP,event=>{
      hit.times.release=Math.max(hit.times.release,arrival)
      hit.times.end=Math.max(hit.times.end,arrival)
      const pending=strike.healing??=[]
      pending.push(event)
      events.heal?.(event)
    })
  }
  if(strike.healing&&hit.elapsed>=arrival){
    for(const {hero,amount} of strike.healing){
      const restored=arena.healHero(hero,amount)
      if(restored)history.heal(hero===arena.ownHero,restored)
    }
    strike.healing=undefined
  }
  if(hit.elapsed>=hit.times.end)return hit.elapsed-hit.times.end
}
