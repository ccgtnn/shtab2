import type {PlayedCard} from '../domain/effects/cardCopy.ts'
import type {Board} from './layout.ts'

export function recentPlays(entries:readonly PlayedCard[],firstHero:number){
  return entries.slice(-8).reverse().map(e=>({
    first:e.owner===firstHero,card:e.hidden?undefined:e.card
  }))
}

// Keep the centre clear for the original log button and the lab layout switch.
export function railLayout(b:Board,lab:boolean){
  if(b.phone||b.h<510)return []
  const {rail,w,h,mid,settings:s}=b
  const x=rail/2+w*s.historyX/100,y=mid+h*s.historyY/100
  const gap=Math.ceil(s.history*.2)+9
  const bottom=lab?Math.max(y+gap,mid+48+h*s.switcherY/100+s.switcher*.24+6):y+gap
  const pitch=Math.floor(Math.min(76,(y-gap-114)/4,(b.hand.field-bottom-8)/4,x*2,(rail-x)*2))
  if(pitch<39)return []
  return Array.from({length:8},(_,i)=>({
    x,y:(i<4?y-gap:bottom)+(i-3.5)*pitch,size:pitch-7
  }))
}
