import type {BodyMaterial} from '../domain/combatFx.ts'
import type {Damage} from '../domain/creatureStates.ts'
import {tones as materials} from '../domain/combatFx.ts'
export {materials}
export type Material=keyof typeof materials
export const creatures=[
  {art:'02',material:'flesh'}, {art:'12',material:'metal'},
  {art:'08',material:'stone'}, {art:'01',material:'shield'},
  {art:'13',material:'metal'}, {art:'17',material:'stone'},
  {art:'06',material:'flesh'},
] as const satisfies readonly {art:string,material:Material}[]

export function materialFor(art:string,body?:BodyMaterial):Material{
  if(body)return body==='energy'?'shield':body
  return creatures.find(c=>c.art===art)?.material??'flesh'
}
export function contactSound(material:Material,loss?:Damage){
  if(loss?.block)return 'shield'
  return loss?.armor?undefined:material
}
