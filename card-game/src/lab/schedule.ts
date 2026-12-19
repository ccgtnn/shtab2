import {releaseDecks} from '../release/duelDecks.ts'
import {archetypes} from '../domain/factions.ts'
import {heroFace} from '../shared/heroFace.ts'

export const profiles=releaseDecks([]).map(d=>({
  name:archetypes[d.id as keyof typeof archetypes],
  face:heroFace({seat:0,faction:d.faction??'neutral'},0)
}))
export function pairing(i:number,seed:number,a=-1,b=-1){
  const k=seed+Math.floor(i/2),size=profiles.length
  const first=a<0?(b<0?k%size:(b+1+k%(size-1))%size):a
  const second=b<0?(first+1+Math.floor(k/size)%(size-1))%size:b
  return {seat:i%2,seed:k,first,second}
}
