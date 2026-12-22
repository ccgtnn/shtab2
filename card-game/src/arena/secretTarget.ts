import {tint,type Identity} from '../domain/factions.ts'
import {pick,type Marker} from '../heroes/markers.ts'

export const portraitHalf=260,portraitZoom=1.35,portraitExtent=1.26
export const heroScale=(radius:number)=>radius*portraitExtent*portraitZoom/portraitHalf
export type SecretTarget={x:number,y:number,r:number,slots:Marker[]}

// Use the actual discs drawn by the workshop, including its quest and spacing rules.
export function secretIndex(target:SecretTarget,x:number,y:number,padding:number){
  const k=heroScale(target.r)
  const id=pick(target.slots,(x-target.x)/k,(y-target.y)/k,padding/k)
  if(!id)return
  const index=target.slots.filter(m=>m.kind==='secret').findIndex(m=>m.id===id)
  if(index>=0)return index
}

// Mirage's dark card frame needs its sand highlight on a small glass orb.
export function secretColor(card:Partial<Identity>){
  return card.faction==='mirage'?'#E9B668':tint(card)
}
