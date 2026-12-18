import {factionNames,type Faction} from '../factions.ts'
import type {Card} from '../cards.ts'

export const factionFilters={own:'Своя фракция',foreign:'Другие фракции',...factionNames}
export type FactionFilter=keyof typeof factionFilters
export type HistoryBonus={faction:FactionFilter,minimum:number,extra:number}

export function deckFaction(cards:readonly Card[]):Faction{
  const counts=new Map<Faction,number>()
  for(const {faction:f} of cards)if(f&&f!=='neutral')counts.set(f,(counts.get(f)??0)+1)
  let best:Faction='neutral',max=0
  for(const [f,n] of counts)if(n>max){max=n;best=f}
  return best
}

export function belongs(card:Card,filter:FactionFilter,home:Faction){
  const f=card.faction??'neutral'
  if(filter==='foreign')return f!=='neutral'&&f!==home
  return f===(filter==='own'?home:filter)
}

function validFilter(f:unknown){
  return typeof f==='string'&&Object.hasOwn(factionFilters,f)
}
export function validFactionFields(s:Record<string,unknown>){
  if('faction' in s&&!validFilter(s.faction))return false
  if(!('bonus' in s))return true
  const b=s.bonus as HistoryBonus
  return !!b&&typeof b==='object'&&Object.keys(b).length===3&&validFilter(b.faction)&&
    Number.isInteger(b.minimum)&&b.minimum>=1&&b.minimum<=99&&Number.isInteger(b.extra)&&b.extra>=1&&b.extra<=9
}

export function bonusText(b?:HistoryBonus,multiple=false){
  if(!b)return ''
  const f=b.faction
  const scope=f==='foreign'?' другой фракции':f==='own'?' своей фракции':f==='neutral'?' без фракции':' фракции «'+factionNames[f]+'»'
  const n=b.minimum,last=n%10
  const noun=n>=11&&n<=14?'карт':last===1?'карту':last>=2&&last<=4?'карты':'карт'
  const played=n===1?'уже разыграли карту':'разыграли хотя бы '+n+' '+noun
  return '. Если за партию вы '+played+scope+', получите ещё '+b.extra+' '+(b.extra===1?'копию':b.extra<5?'копии':'копий')+(multiple?' каждой выбранной карты':'')
}
