import {strikeProfiles} from './strike.ts'
import {magicProfiles} from './magic.ts'
import {iceProfiles} from './ice.ts'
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
  let desktopHero:typeof hero|undefined
  function heroChange(phone:boolean){
    if(phone)return hero
    if(!desktopHero){
      try{desktopHero=restore(JSON.parse(read('voidbreakers.sandbox.heroes.desktop')??'null'),hero)}
      catch{desktopHero=hero}
    }
    return desktopHero
  }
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
  return {...strikeProfiles(read),unit,hero,heroChange,silence,byRarity,poisonIcon,aura,ice:iceProfiles(read),magic:magicProfiles(read)}
}

export function mobileAppearance(){
  return appearance(key=>{try{return localStorage.getItem(key)}catch{return null}})
}

export function traitProfile(style:ReturnType<typeof appearance>,legend:boolean){
  const tier=style.byRarity[legend?'legend':'normal']
  return {...style.unit,...tier.silence,...tier.freeze,...tier.barrier,...tier.cloak,...tier.divine,...tier.taunts,...tier.windfury,...tier.rattle,legend}
}

// Keep the editor sliders and the live layers on the same rarity profile.
export function actionProfile(style:ReturnType<typeof appearance>,visual:string,legend:boolean,phone:boolean){
  const tier=style.byRarity[legend?'legend':'normal']
  const unit=traitProfile(style,legend)
  switch(visual){
    case 'placement':return Object.assign(unit,tier.placement)
    case 'bleed':return Object.assign(unit,tier.bleed)
    case 'aura':return Object.assign(unit,style.aura(legend,phone))
    case 'lifesteal':case 'lifestealMark':return Object.assign(unit,tier.lifesteal)
    case 'rebirthMark':return Object.assign(unit,tier.rebirth)
    case 'poison':case 'poisonMark':return Object.assign(unit,{poisonIcon:style.poisonIcon},tier.poison)
    default:return unit
  }
}

export function placementFor(style:ReturnType<typeof appearance>,card?:Creature){
  const legend=!!(card?.legend||card?.profile?.gold||card?.rarity==='legendary')
  return {...style.unit,...style.byRarity[legend?'legend':'normal'].placement,...card?.profile?.placement,legend}
}
