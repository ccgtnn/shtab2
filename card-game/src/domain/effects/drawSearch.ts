import {tribes} from '../abilityBuilder.ts'
import type {Card,Tribe} from '../cards.ts'
import {schools,type School} from '../factions.ts'
import {validDelta} from './price.ts'

export const drawKinds={any:'Любая карта',spell:'Заклинание',creature:'Существо',weapon:'Оружие'}
export const costOps={min:'Не меньше',max:'Не больше',equal:'Ровно'}
export type SearchDraw={
  action:'draw',target:'search',amount:number,kind:keyof typeof drawKinds,
  tribe?:Tribe,random?:true,school?:School|'distinct',cost?:{op:keyof typeof costOps,value:number},delta?:number
}
export function validSearch(s:Record<string,unknown>){
  if('tribe' in s&&(s.kind!=='creature'||typeof s.tribe!=='string'||!Object.hasOwn(tribes,s.tribe)))return false
  if('random' in s&&s.random!==true)return false
  if(typeof s.kind!=='string'||!Object.hasOwn(drawKinds,s.kind))return false
  if('school' in s&&(s.kind!=='spell'||typeof s.school!=='string'||s.school!=='distinct'&&!Object.hasOwn(schools,s.school)))return false
  if('delta' in s&&!validDelta(s.delta))return false
  if('cost' in s){
    const c=s.cost as SearchDraw['cost']
    if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).length!==2||typeof c.op!=='string'||
      !Object.hasOwn(costOps,c.op)||!Number.isInteger(c.value)||c.value<0||c.value>99)return false
  }
  return Object.keys(s).every(k=>['action','target','amount','kind','tribe','random','school','cost','delta'].includes(k))
}
export function qualifiesDraw(card:Card,s:SearchDraw,used:ReadonlySet<School>){
  if(s.tribe&&(card.kind!=='creature'||card.tribe!==s.tribe))return false
  if(s.kind!=='any'&&card.kind!==s.kind)return false
  if(s.cost){
    const {op,value}=s.cost
    if(op==='min'?card.cost<value:op==='max'?card.cost>value:card.cost!==value)return false
  }
  const school=card.school??'none'
  return s.school==='distinct'?school!=='none'&&!used.has(school):!s.school||s.school===school
}
