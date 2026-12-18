import type {Filter} from './model.ts'

export const parts={both:'атаку и текущее здоровье',attack:'атаку',health:'текущее здоровье'}
export const removable={all:'все усиления и ослабления',buffs:'усиления',debuffs:'ослабления'}
export const changes={copyStats:'Скопировать характеристики',cleanse:'Снять модификаторы'}
export type UnitChange={target:'chosenUnit',filter?:Filter,amount?:never}&(
  {action:'copyStats',part:keyof typeof parts}|{action:'cleanse',part:keyof typeof removable})
export function validPart(action:'copyStats'|'cleanse',value:unknown){
  return typeof value==='string'&&Object.hasOwn(action==='copyStats'?parts:removable,value)
}
