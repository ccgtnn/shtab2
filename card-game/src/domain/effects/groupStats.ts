import type {Filter} from './model.ts'
import {conditionText,restricted} from './filters.ts'

export const groupTargets={allUnits:'Все существа',allOthers:'Все, кроме источника',neighbors:'Соседи источника'}
export const lifetimes={board:'Пока получатель на поле',nextStart:'До начала вашего следующего хода',turn:'До конца хода'}
type Delta={attack:number,health:number,duration:keyof typeof lifetimes}
export type GroupStats=Delta&{action:'groupStats',target:keyof typeof groupTargets,filter?:Filter,amount?:never}
export type AppliedDelta=Delta&{owner:number}
export const groupLabel='Изменить характеристики группы'
export function newGroup(spell=false):GroupStats{
  return {action:'groupStats',target:spell?'allUnits':'allOthers',attack:1,health:1,duration:'board',filter:{side:'ally',health:'any'}}
}
export function validGroup(s:Record<string,unknown>){
  const delta=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&Math.abs(n)<=99
  return typeof s.target==='string'&&Object.hasOwn(groupTargets,s.target)&&
    typeof s.duration==='string'&&Object.hasOwn(lifetimes,s.duration)&&
    delta(s.attack)&&delta(s.health)&&(s.attack!==0||s.health!==0)
}
const signed=(n:number)=>n>0?'+'+n:String(n)
export function deltaText({attack,health,duration}:Delta){
  const stats=attack&&health?signed(attack)+'/'+signed(health):attack?signed(attack)+' к атаке':signed(health)+' к здоровью'
  return stats+(duration==='board'?'':' '+lifetimes[duration].toLowerCase())
}
export function groupText(s:GroupStats){
  const f=s.filter,side=f?.side??'either'
  const who=side==='ally'?'союзным ':side==='enemy'?'вражеским ':''
  const scope=s.target==='neighbors'?'соседям этого существа':(s.target==='allOthers'&&side!=='enemy'?'остальным ':'всем ')+who+'существам'
  const rest=f&&{...f,side:'either' as const}
  return 'дайте '+scope+' '+deltaText(s)+(rest&&restricted(rest)?' ('+conditionText(rest)+')':'')
}

// Separate signs even if they cancel. Dispel and expiry can then remove one part independently.
export function stack(list:readonly AppliedDelta[]=[],s:GroupStats,owner:number){
  const next=list.slice()
  for(const sign of [1,-1]){
    const attack=s.attack*sign>0?s.attack:0,health=s.health*sign>0?s.health:0
    if(!attack&&!health)continue
    const i=next.findIndex(x=>x.owner===owner&&x.duration===s.duration&&(x.attack||x.health)*sign>0)
    const prev=next[i]
    next[i<0?next.length:i]={owner,duration:s.duration,attack:attack+(prev?.attack??0),health:health+(prev?.health??0)}
  }
  return next
}
export function total(list:readonly AppliedDelta[]|undefined,stat:'attack'|'health',sign=0){
  return list?.reduce((n,d)=>n+(!sign||d[stat]*sign>0?d[stat]:0),0)??0
}
