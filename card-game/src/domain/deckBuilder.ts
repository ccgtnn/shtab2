import type {Card} from './cards.ts'
import {factions,type Faction} from './factions.ts'

export type Home=Exclude<Faction,'neutral'>
export type DeckList={id:string,name:string,faction:Home,ids:string[]}
export const deckSize=30
export const copyLimit=(c:Card)=>c.rarity==='legendary'?1:2
export const eligible=(c:Card,home:Home)=>!!c.cardId&&!c.token&&(!c.faction||c.faction==='neutral'||c.faction===home)

// Keep missing IDs visible for repair after changes to the local card catalog.
export function checkDeck(list:DeckList,library:readonly Card[]){
  const pool=new Map(library.map(c=>[c.cardId,c]))
  const counts=new Map<string,number>()
  const cards:Card[]=[]
  const curve:number[]=Array(8).fill(0)
  let error=list.ids.length>deckSize?'Слишком много карт':''
  for(const id of list.ids){
    const n=(counts.get(id)??0)+1
    counts.set(id,n)
    const c=pool.get(id)
    if(!c){error='Карта отсутствует в каталоге';continue}
    if(!eligible(c,list.faction))error='Недоступная карта · '+c.name
    else if(n>copyLimit(c))error='Превышен лимит · '+c.name
    cards.push(c)
    curve[Math.min(7,c.cost)]++
  }
  return {cards,curve,counts,error,ready:!error&&cards.length===deckSize&&!!list.name.trim()}
}
export function parseDecks(raw:string):DeckList[]{
  const rows=JSON.parse(raw)
  const seen=new Set<string>()
  if(!Array.isArray(rows))throw Error('Ожидался список колод')
  return rows.map(row=>{
    const {id,name,faction,ids}=row??{}
    if(typeof id!=='string'||!/^custom-[a-z0-9-]{1,64}$/i.test(id)||seen.has(id)||
       typeof name!=='string'||!name.trim()||name.length>60||
       typeof faction!=='string'||!Object.hasOwn(factions,faction)||
       !Array.isArray(ids)||ids.length>deckSize||!ids.every(x=>typeof x==='string'&&x.length&&x.length<=100))
      throw Error('Некорректная колода')
    seen.add(id)
    return {id,name:name.trim(),faction:faction as Home,ids}
  })
}
