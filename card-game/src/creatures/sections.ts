import {marks,type Mark} from '../scene/creature/marks.ts'
import {groups,type Settings} from './settings.ts'
import type {CategoryId} from './comparisons.ts'
import type {PreviewState as State} from '../scene/creature/veil.ts'

export type Key=keyof Settings
export type Effect='windfury'|'aura'|State|Mark|'taunts'|'silence'
export const effects=['taunts','divine','barrier','cloak','silence','freeze','bleed',...marks,'aura','windfury'] as const
const numbers=(name:keyof typeof groups)=>groups[name].map(([key])=>key)
function section(title:string,...keys:Key[]){return {title,keys}}
export const sections={
  combat:section('Боевые реакции','reaction','amount','hitStyle','deathStyle','reactionPower','reactionShake','reactionSpeed','guardVoice','breakVoice','armorVolume'),
  portrait:section('Портрет','face','side','size','zoom','panX','panY'),
  turn:section('Ход и атака','state','readyY','sleepPath','sleepSize','sleepY','sleepSwing','sleepShade','turnLight','turnWidth','turnSpeed'),
  frames:section('Рамка и форма','frame','shape','ratio','thickness',...numbers('Свет и движение')),
  rarity:section('Редкость','legend','legendStyle','goldWidth','goldGlow','legendAnimate','glint','orbit','orbitPower','goldSpeed'),
  health:section('Характеристики',...numbers('Характеристики')),
  stats:section('Медальоны и цифры','style',...numbers('Медальоны и цифры')),
  taunts:section('Провокация','taunt','tauntStyle','guardWidth','guardHeight','finish','relief','ghost'),
  silence:section('Безмолвие','silence',...numbers('Безмолвие')),
  divine:section('Божественный щит','divine','divineStyle','divineMotion',...numbers('Божественный щит')),
  bleed:section('Капля крови','bleed','bleedStyle','dropMotion','bleedRounds','countSize','dropSize','dropX','dropY','bleedPower','dropGlow','dropPulse','flowSpeed','dropTravel'),
  windfury:section('Неистовство ветра','windfury','windLeft','windStyle','windColor','windDirection',...numbers('Неистовство ветра')),
  aura:section('Аура','aura','auraStyle','auraColor',...numbers('Аура')),
  placement:section('При размещении','placementStyle','placementColor',...numbers('При размещении')),
  poison:section('Яд','poison','poisonIcon','poisonColor','poisonStyle','poisonSize','poisonY','poisonGlow','poisonEffect','poisonScale','poisonSpeed'),
  rattle:section('Предсмертный хрип','rattle','rattleIcon','rattleColor','rattleStyle',...numbers('Предсмертный хрип')),
  lifesteal:section('Похищение жизни','lifesteal','lifestealIcon','lifestealColor','lifestealStyle',...numbers('Похищение жизни')),
  rebirth:section('Перерождение','rebirth','rebirthIcon','rebirthColor','rebirthStyle',...numbers('Перерождение')),
  cloak:section('Маскировка','cloak','cloakStyle',...numbers('Маскировка')),
  freeze:section('Заморозка','freeze',...numbers('Заморозка')),
  barrier:section('Неуязвимость','barrier',...numbers('Неуязвимость'))
}
export type Section=keyof typeof sections
export function owner(id:CategoryId):Section|undefined{
  if(id==='poisonFx')return 'poison'
  if(id==='sleep'||id==='targets')return 'turn'
  if(id==='knights'||id==='finishes')return 'taunts'
  if(id==='effects')return undefined
  return id
}
export function active(key:Effect,s:Settings){
  if(key==='taunts')return s.taunt!=='none'
  if(key==='silence')return s.silence!=='off'
  return s[key]
}

export function inactiveEffect(id:CategoryId,s:Settings){
  const key=owner(id)
  return effects.find(effect=>key===effect&&!active(effect,s))
}

// One order for the settings menu, comparison menu and quick effect buttons.
export const menuGroups=[
  ['Оформление',['portrait','frames','rarity','health','stats']],
  ['Бой',['turn','sleep','targets','combat']],
  ['Защита',['taunts','knights','finishes','divine','barrier','cloak']],
  ['Состояния',['silence','freeze','bleed','effects']],
  ['Способности',['placement','poison','poisonFx','rattle','rebirth','lifesteal','aura','windfury']]
] as const satisfies readonly (readonly [string,readonly (Section|CategoryId)[]])[]

export function menu(select:HTMLSelectElement,items:Record<string,{title:string}>){
  for(const [title,keys] of menuGroups){
    const group=document.createElement('optgroup')
    group.label=title
    for(const key of keys)if(items[key])group.append(new Option(items[key].title,key))
    if(group.childElementCount)select.append(group)
  }
}

export function turnVisible(key:Key,state:Settings['state'],mixed:boolean,comparison?:CategoryId){
  if(comparison==='turn')return key!=='state'
  if(comparison==='sleep')return key.startsWith('sleep')||key==='turnSpeed'
  if(comparison==='targets')return key==='turnLight'||key==='turnWidth'||key==='turnSpeed'
  if(mixed||key==='state')return true
  if(state==='normal')return false
  if(key==='turnSpeed')return state!=='chosen'
  if(state==='spent'||state==='tired')return key.startsWith('sleep')
  return key==='turnLight'||key===(state==='ready'?'readyY':'turnWidth')
}
