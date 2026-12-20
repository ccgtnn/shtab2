import type {CreatureRecipe,Effect,Recipe,Step} from '../domain/effects/model.ts'

export function creature(keywords:CreatureRecipe['keywords'],...effects:Effect[]):CreatureRecipe{
  return {version:3,keywords,auras:[],effects}
}
export function spell(step:Step):Recipe{
  return {version:2,keywords:[],effects:[{when:'play',steps:[step]}]}
}
