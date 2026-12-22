import type {Card} from '../domain/cards.ts'
import {impact,smooth} from './summon.ts'

const effects={
  'VB-B2000245':'procession',
  'VB-B2000008':'cutlasses','VB-B2000016':'tusks','VB-B2000028':'winter','VB-B2000036':'inferno',
  'VB-B2000052':'genesis','VB-B2000060':'memory','VB-B2000091':'worlds','VB-B2000092':'beacon',
  'VB-B2000093':'souls','VB-B2000094':'fracture','VB-B2000108':'standards',
  'VB-B2000128':'hive','VB-B2000136':'spores','VB-B2000148':'sand','VB-B2000156':'mirrors',
  'VB-B2000188':'claws','VB-B2000196':'hunt'
} as const

export function legendFrame(card:Card,t:number){
  const id=card.cardId
  if(!id||!Object.hasOwn(effects,id)||card.profile?.summon?.visual!==undefined||t<=0||t>=1)return
  const hit=impact.A,release=smooth((t-hit)/(1-hit))
  const open=smooth(t/.38),lift=1.13*(1-smooth((t-.29)/(hit-.29)))
  const flash=Math.exp(-(((t-hit)/.068)**2))
  return {effect:effects[id as keyof typeof effects],t,open,lift,flash,release,
    alpha:smooth(t/.16)*(1-release),span:open*(1-.58*release)}
}
export type Entrance=NonNullable<ReturnType<typeof legendFrame>>
