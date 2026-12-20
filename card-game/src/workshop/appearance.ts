import type {Creature} from '../domain/cards.ts'
import {profileData} from '../creatures/rarityEffects.ts'
import {storageKey} from '../creatures/settings.ts'
import {restore} from '../heroes/settings.ts'

// The mobile workshop provides the art direction. Never import demo HP,
// active abilities, roster edits or the layout of the workshop.
export function appearance(read:(key:string)=>string|null){
  const {settings:unit,byRarity}=profileData(read(storageKey('phone')),'phone')
  const poisonIcon=unit.poisonIcon
  unit.poisonIcon='B'
  unit.taunt='none'
  unit.windfury=unit.cloak=unit.lifesteal=unit.aura=unit.bleed=false
  const silence=unit.silence==='off'?'A':unit.silence
  unit.silence='off'
  let hero=restore(null)
  try{hero=restore(JSON.parse(read('voidbreakers.sandbox.heroes.phone')??'null'))}catch{}
  hero.freeze=hero.bleed=hero.divine=hero.barrier=hero.cloak=false
  let desktop:ReturnType<typeof profileData>|undefined
  function aura(legend:boolean,phone:boolean){
    if(!phone&&!desktop){
      try{desktop=profileData(read(storageKey('desktop')),'desktop')}
      catch{desktop=profileData(null,'desktop')}
    }
    const profile=phone?undefined:desktop
    const override=(profile?.byRarity??byRarity)[legend?'legend':'normal'].aura
    const {auraStyle,auraSpread,auraEdge,auraSpeed,auraColor,auraPower}={...(profile?.settings??unit),...override}
    return {auraStyle,auraSpread,auraEdge,auraSpeed,auraColor,auraPower}
  }
  return {unit,hero,silence,byRarity,poisonIcon,aura}
}

export function mobileAppearance(){
  return appearance(key=>{try{return localStorage.getItem(key)}catch{return null}})
}

export function traitProfile(style:ReturnType<typeof appearance>,legend:boolean){
  const tier=style.byRarity[legend?'legend':'normal']
  return {...style.unit,...tier.taunts,...tier.windfury,legend}
}

export function placementFor(style:ReturnType<typeof appearance>,card?:Creature){
  const legend=!!card?.legend
  return {...style.unit,...style.byRarity[legend?'legend':'normal'].placement,...card?.profile?.placement,legend}
}
