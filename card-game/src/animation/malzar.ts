import type {Card} from '../domain/cards.ts'
import {impact,smooth} from './summon.ts'

export function riftFrame(card:Card,t:number){
  if(card.cardId!=='VB-B2000176'||card.profile?.summon?.visual!==undefined||t<=0||t>=1)return
  const hit=impact.A
  const reach=smooth(t/.4)*(1-smooth((t-.57)/.34))
  const shock=Math.exp(-(((t-hit)/.068)**2))
  const alpha=smooth(t/.17)*(1-smooth((t-hit)/(1-hit)))
  return {t,reach,shock,alpha,lift:1.13*(1-smooth((t-.29)/(hit-.29)))}
}
export type RiftFrame=NonNullable<ReturnType<typeof riftFrame>>
