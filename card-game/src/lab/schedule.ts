import {playDecks} from '../release/duelDecks.ts'
import {archetypes} from '../domain/factions.ts'
import {heroFace} from '../shared/heroFace.ts'

export const profiles=playDecks([]).map(d=>({
  id:d.id,name:archetypes[d.id as keyof typeof archetypes],
  face:heroFace({seat:0,faction:d.faction??'neutral'},0)
}))
export function pairing(i:number,seed:number,a=-1,b=-1){
  const k=seed+Math.floor(i/2),size=profiles.length
  const first=a<0?(b<0?k%size:(b+1+k%(size-1))%size):a
  const second=b<0?(first+1+Math.floor(k/size)%(size-1))%size:b
  return {seat:i%2,seed:k,first,second}
}

// When a participant has a specialist, swap the starting seat with its deck.
export function scheduled(i:number,seed:number,a:number,b:number,pinned:boolean){
  const pair=pairing(i,seed,a,b)
  if(!pinned)return pair
  if(a>=0&&b<0)pair.second=(a+1+pair.seed%(profiles.length-1))%profiles.length
  if(pair.seat)return {...pair,first:pair.second,second:pair.first}
  return pair
}
export function trainingSamples<T extends {seat:number}>(samples:T[],seat?:number){
  return seat===undefined?samples:samples.filter(s=>s.seat===seat)
}
