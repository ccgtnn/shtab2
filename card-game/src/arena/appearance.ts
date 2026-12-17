import {loadProfile,storageKey} from '../creatures/settings.ts'
import {restore} from '../heroes/settings.ts'

// The mobile workshop provides the art direction. Never import demo HP,
// active abilities, roster edits or the layout of the workshop.
export function appearance(read:(key:string)=>string|null){
  const unit=loadProfile(read(storageKey('phone')),'phone').settings
  unit.poisonIcon='B'
  unit.lifesteal=unit.aura=unit.bleed=false
  const silence=unit.silence==='off'?'A':unit.silence
  unit.silence='off'
  let hero=restore(null)
  try{hero=restore(JSON.parse(read('voidbreakers.sandbox.heroes.phone')??'null'))}catch{}
  hero.freeze=hero.bleed=hero.divine=hero.barrier=hero.cloak=false
  return {unit,hero,silence}
}

export function mobileAppearance(){
  return appearance(key=>{try{return localStorage.getItem(key)}catch{return null}})
}
