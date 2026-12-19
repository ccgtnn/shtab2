import type {Player} from '../domain/duel.ts'
import {fit,type Board} from './layout.ts'

export const crops={
  'warrior-04':[.5,.30,.74],
  'priest-10':[.50,.30,.72]
} as const
export function heroFace(player:Pick<Player,'seat'|'faction'>|undefined,side:number){
  switch(player?.faction){
    case 'legions':return 'warrior-04'
    case 'arcanum':return 'priest-10'
    case 'college':return 'serafina'
    default:return (player?.seat??side)?'irga':'serafina'
  }
}

export function manaBox(b:Board,s:Board['sides'][number]){
  const {phone,hero,w,h,settings:o}=b
  const dir=b.flank&&!s.side?-1:1
  const size=(phone?fit(w*.228,72,100):fit(hero*2.4,110,148))*o.mana/100
  const width=Math.min(w-8,size),height=width*(phone?.69:.44)
  const base=phone?(b.flank?s.x+dir*w*.344:w*.125):s.x-hero*2.48-width/2
  return {width,height,x:fit(base+w*o.manaX/100,width/2+4,w-width/2-4),
    y:fit(s.y+h*o.manaY/100,height/2+4,h-height/2-4)}
}
