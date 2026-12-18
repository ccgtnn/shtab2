import type {Card} from '../domain/cards.ts'
import {factions,type Archetype,type Faction} from '../domain/factions.ts'
import {originals} from './library.ts'

export const size=30
export const homes=(Object.keys(factions) as (keyof typeof factions)[]).filter(f=>factions[f].paths.length)
export type Lineup={home:typeof homes[number],cards:Card[]}

// Stable slots retain local editor overrides and exclude duplicates made in the editor.
export function releasePool(library:readonly Card[]){
  return library.filter(c=>c.cardId&&Object.hasOwn(originals,c.cardId)&&!c.token)
    .sort((a,b)=>a.cost-b.cost||a.cardId!.localeCompare(b.cardId!))
}
export function eligible(pool:readonly Card[],home:Faction){
  return pool.filter(c=>c.faction===home||c.faction==='neutral')
}
export function starter(pool:readonly Card[],home:Lineup['home'],path:Archetype){
  const own=pool.filter(c=>c.faction===home)
  const core=own.filter(c=>c.archetype===path||c.archetype==='shared').slice(0,size)
  const neutral=pool.filter(c=>c.faction==='neutral')
  // Sample across the mana curve instead of taking only the cheapest cards.
  const n=Math.min(neutral.length,size-core.length)
  const phase=path===factions[home].paths[0] ? .25 : .75
  for(let i=0;i<n;i++)core.push(neutral[Math.floor((i+phase)*neutral.length/n)])
  return [...core,...own.filter(c=>!core.includes(c))].slice(0,size)
}
export function validDeck(pool:readonly Card[],home:Faction,cards:readonly Card[]){
  const allowed=eligible(pool,home)
  return cards.length===size&&new Set(cards.map(c=>c.cardId)).size===size&&cards.every(c=>allowed.includes(c))
}
