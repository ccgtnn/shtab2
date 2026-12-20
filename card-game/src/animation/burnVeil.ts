import {smooth} from './summon.ts'
import type {Damage} from '../domain/creatureStates.ts'

export const veilContact=.45,veilEnd=1.54
export function veilPower(t:number){
  return smooth(t/.52)*(1-smooth((t-.64)/(veilEnd-.64)))
}

// Only hold the digits until contact if no later effect has changed them.
export function beforeContact(age:number,hit:{loss:Damage,hp:number},hp:number,armor:number){
  if(age>=veilContact||!hp||hit.hp!==hp||hit.loss.left!==armor)return
  return {hp:hp+hit.loss.hp,armor:armor+hit.loss.armor}
}
