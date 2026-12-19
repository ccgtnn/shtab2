import type {Card} from '../domain/cards.ts'
import {withDefaults,validMotion,type Defaults} from '../domain/fxSettings.ts'
import {validPlayFx} from '../domain/playFx.ts'
import {validCombatFx} from '../domain/combatFx.ts'
import {validSummon} from '../domain/summon.ts'
import {validCardExit} from '../domain/cardExit.ts'

export const settingsKey='voidbreakers.fx.defaults.1'
export function readDefaults():Defaults{
  try{
    const raw=JSON.parse(localStorage.getItem(settingsKey)??'{}')
    if(raw&&typeof raw==='object'&&!Array.isArray(raw)&&Object.entries(raw).every(([k,v])=>
      k==='motion'?validMotion(v):k==='playFx'?validPlayFx(v):k==='deathFx'?validCombatFx(k,v):
      k==='cardExit'?validCardExit(v):k==='summon'&&validSummon(v)))return raw
  }catch{}
  return {}
}
export function battleCards(cards:Card[]){
  const defaults=readDefaults()
  return cards.map(card=>withDefaults(card,defaults))
}
