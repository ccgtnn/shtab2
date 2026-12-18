import type {Filter} from './model.ts'
import {presenceText} from './filters.ts'

export type PriceRule={delta:number,test:Filter}
export const validDelta=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&Math.abs(v)<=99
export function priceText(delta:number){
  const n=Math.abs(delta)
  const mana=n%10===1&&n!==11?'ману':'маны'
  return delta?'стоит на '+n+' '+mana+' '+(delta>0?'больше':'меньше'):''
}
export function ruleText(rule:PriceRule){
  return 'Эта карта '+priceText(rule.delta)+', '+presenceText(rule.test)+'.'
}
