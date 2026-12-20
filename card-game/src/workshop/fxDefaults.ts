import {strikeProfiles} from './strike.ts'
import {compileRattle} from '../domain/effects/creature.ts'
import {applyActionDefaults,families,validActionFx,type ActionDefaults} from '../domain/actionFx.ts'
export const actionKey='voidbreakers.action.defaults.1'
export function readActions():ActionDefaults{
  try{
    const data=JSON.parse(localStorage.getItem(actionKey)??'{}')
    if(data&&typeof data==='object'&&!Array.isArray(data)&&Object.entries(data).every(([key,v])=>Object.hasOwn(families,key)&&validActionFx(v)))return data
  }catch{}
  return {}
}
import type {Card} from '../domain/cards.ts'
import {withDefaults,validMotion,type Defaults} from '../domain/fxSettings.ts'
import {validPlayFx} from '../domain/playFx.ts'
import {validCreatureFx} from '../domain/creatureFx.ts'
import {validCombatFx} from '../domain/combatFx.ts'
import {validSummon} from '../domain/summon.ts'
import {validCardExit} from '../domain/cardExit.ts'

export const settingsKey='voidbreakers.fx.defaults.1'
export function readDefaults():Defaults{
  try{
    const raw=JSON.parse(localStorage.getItem(settingsKey)??'{}')
    if(raw&&typeof raw==='object'&&!Array.isArray(raw)&&Object.entries(raw).every(([k,v])=>
      k==='placement'||k==='reactionFx'?validCreatureFx(k,v):
      k==='motion'?validMotion(v):k==='playFx'?validPlayFx(v):k==='deathFx'?validCombatFx(k,v):
      k==='cardExit'?validCardExit(v):k==='summon'&&validSummon(v)))return raw
  }catch{}
  return {}
}
export function battleCards(cards:Card[]){
  const defaults=readDefaults()
  const actions=readActions()
  const {resolveStrike}=strikeProfiles(key=>localStorage.getItem(key))
  return cards.map(card=>{
    const next=withDefaults(card,defaults)
    if(next.kind==='spell'&&!next.recipe&&next.spell==='silence'&&!next.fx&&actions.silence)next.fx=actions.silence
    if(next.kind==='spell'&&next.fx)next.fx=resolveStrike(next.fx)
    if(next.recipe){
      next.recipe=applyActionDefaults(next.recipe,actions,resolveStrike)
      if(next.recipe!==card.recipe&&next.kind==='creature'){
        const rattle=compileRattle(next.recipe)
        if(rattle)next.abilities={...next.abilities,rattle}
      }
    }
    return next
  })
}
