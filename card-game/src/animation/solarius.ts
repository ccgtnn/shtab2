import type {Card} from '../domain/cards.ts'
import {impact,smooth} from './summon.ts'

export function solarFrame(card:Card,t:number){
  if(card.cardId!=='VB-B2000116'||card.profile?.summon?.visual!==undefined||t<=0||t>=1)return
  const hit=impact.A
  const wave=Math.max(0,(t-hit)/(1-hit))
  const open=smooth((t-.04)/.39)
  const flash=Math.exp(-(((t-hit)/.075)**2))
  return {open,wave,flash,alpha:smooth(t/.19)*(1-smooth(wave)),
    lift:1.13*(1-smooth((t-.29)/(hit-.29))),fold:smooth((t-.51)/.37)}
}
export type SolarFrame=NonNullable<ReturnType<typeof solarFrame>>
