import type {Card} from '../domain/cards.ts'
import {archetypes,factions,type Faction} from '../domain/factions.ts'

// Fixture lists only. No rules or effects depend on a preset or release number.
const lists=[
  ['legions','hounds',1,17,[65,71,72,73,81,84,88]],
  ['legions','mammoths',9,17,[69,72,75,78,80,90,92]],
  ['college','ice',21,37,[66,68,74,79,82,86,89]],
  ['college','flame',29,37,[67,70,71,75,76,81,85]],
  ['arcanum','genesis',45,61,[68,69,77,80,83,87,92]],
  ['arcanum','memory',53,61,[66,70,74,82,91,93,94]]
] as const

const secondLists=[
  ['sun','machine',101,117,[65,71,72,73,81,84,88]],
  ['sun','fanatics',109,117,[68,69,77,80,83,87,92]],
  ['growth','expansion',121,137,[69,72,75,78,80,90,92]],
  ['growth','swarm',129,137,[65,71,72,73,81,84,88]],
  ['mirage','blades',141,157,[65,71,72,73,81,84,88]],
  ['mirage','court',149,157,[68,69,77,80,83,87,92]],
  ['cult','awakening',161,177,[65,71,173,173,81,84,88]],
  ['cult','ritual',169,177,[68,69,77,80,83,87,92]],
  ['flawless','tamers',181,197,[65,71,72,73,81,84,88]],
  ['flawless','trophies',189,197,[181,181,184,187,83,87,92]]
] as const

export type DuelDeck={id:string,name:string,faction?:Faction,cards:Card[]}
export function releaseDecks(library:readonly Card[]):DuelDeck[]{
  return buildDecks(library,lists)
}
// Training schedules retain the original six profiles and their indices.
export function playDecks(library:readonly Card[]){
  return buildDecks(library,[...lists,...secondLists])
}
function buildDecks(library:readonly Card[],rows:readonly (typeof lists[number]|typeof secondLists[number])[]):DuelDeck[]{
  const pool=new Map(library.filter(c=>!c.token).map(c=>[c.cardId,c]))
  return rows.map(([faction,id,start,shared,fillers])=>{
    const cards:Card[]=[]
    function add(n:number,copies:number){
      const c=pool.get('VB-B2000'+String(n).padStart(3,'0'))
      if(c)for(let i=0;i<copies;i++)cards.push(c)
    }
    for(let i=0;i<8;i++)add(start+i,i===(id==='awakening'?0:7)?1:2)
    for(let i=0;i<8;i++)add(shared+i%(faction==='college'?8:4),1)
    for(const n of fillers)add(n,1)
    return {id,faction,name:factions[faction].name+' · '+archetypes[id],cards}
  })
}

// Only the two initial shuffles use this source. Effects retain Match.random.
export function shuffleSource(code:string){
  if(!code)return
  let state=Number(code)>>>0
  return ()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
}
