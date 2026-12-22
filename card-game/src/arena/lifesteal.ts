import {stolenHealth} from '../domain/lifesteal.ts'
import type {Hit,Arena} from '../animation/arena.ts'
import type {CreatureStates} from '../domain/creatureStates.ts'

export type Healing={power?:boolean,hero:number,amount:number,contact:number}
export function drain(arena:Arena,states:CreatureStates,hit:Hit,fromHP:number,toHP:number,report:(event:Healing)=>void){
  function apply(source:number,loss:number,before:number,hero:number){
    if(!states.get(source).lifesteal||arena.hero(source))return
    // Even a frame spanning poison execution only counts the initial hit.
    const amount=arena.availableHealing(hero,stolenHealth(before,loss))
    if(!amount)return
    report({hero,amount,contact:hit.to})
  }
  apply(hit.from,hit.direct?.hp??0,toHP,arena.ownHero)
  apply(hit.to,hit.reply?.hp??0,fromHP,arena.friendly(hit.to)?arena.ownHero:arena.enemyHero)
}
