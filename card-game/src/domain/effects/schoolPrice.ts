import {schools,type School} from '../factions.ts'
import {priceText,validDelta} from './price.ts'

export const schoolPriceLabel='Цена следующих заклинаний'
export type SchoolPrice={action:'schoolPrice',target:'free',school:School,count:number,delta:number,amount?:never}
export function newSchoolPrice():SchoolPrice{
  return {action:'schoolPrice',target:'free',school:'ice',count:1,delta:-1}
}
export function validSchoolPrice(s:Record<string,unknown>){
  return Object.keys(s).length===5&&s.target==='free'&&typeof s.school==='string'&&Object.hasOwn(schools,s.school)&&
    typeof s.count==='number'&&Number.isInteger(s.count)&&s.count>=1&&s.count<=99&&validDelta(s.delta)&&s.delta!==0
}
export function schoolPriceText(s:SchoolPrice){
  const school=s.school==='none'?'без школы':'школы «'+schools[s.school]+'»'
  const n=s.count,last=n%10
  const one=last===1&&n!==11
  const noun=one?'заклинание':last>=2&&last<=4&&(n<12||n>14)?'заклинания':'заклинаний'
  const subject=n===1?'следующее ваше заклинание':'следующие '+n+' ваших '+noun
  return subject+' '+school+' '+priceText(s.delta).replace('стоит',n===1?'стоит':'стоят')
}
