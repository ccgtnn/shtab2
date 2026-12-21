import type {Faction} from '../domain/factions.ts'
import type {PlayedCard} from '../domain/effects/cardCopy.ts'
import {smooth} from './summon.ts'

// Rotation in radians, number of ornaments and the way they travel.
const rhythms={
  arcanum:[1.8,4,'orbit'],sun:[.42,12,'rays'],legions:[0,3,'slash'],
  college:[-1.08,6,'crystal'],cult:[-2.1,5,'inward'],growth:[.78,7,'leaf'],
  mirage:[1.35,4,'echo'],flawless:[0,8,'facet']
} as const

export function sealFrame(home:Faction,age:number){
  if(home==='neutral'||home==='depths'||age<0||age>=.72)return
  const [spin,count,shape]=rhythms[home]
  const open=smooth(age/.16),release=smooth((age-.39)/.33),u=age/.72
  // Charge the rim first, then send the luminous crest towards the board.
  const bloom=smooth((age-.035)/.24)
  const flash=Math.exp(-(((age-.245)/.086)**2))
  const rise=100+50*bloom+48*release
  return {home,shape,count,u,bloom,flash,rise,angle:spin*(1-(1-u)**2),
    size:.54+.4*open+.06*release,alpha:open*(1-release)}
}
export type Seal=NonNullable<ReturnType<typeof sealFrame>>

// Observe committed plays. Repaint and resize must never replay the last spell.
export function spellCue(){
  let seen=0,start=0,home:Faction='neutral'
  return {
    reset(entries:readonly PlayedCard[]){seen=entries.length;home='neutral'},
    sample(entries:readonly PlayedCard[],owner:number,faction:()=>Faction,time:number){
      if(entries.length!==seen){
        const entry=entries.at(-1)
        const cast=entries.length>seen&&entry?.owner===owner&&entry.card.kind==='spell'
        home=cast?faction():'neutral'
        seen=entries.length
        start=time
      }
      return sealFrame(home,time-start)
    }
  }
}
