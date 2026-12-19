import {discoveryCatalog} from '../release/cardPool.ts'
import {releaseDecks,type DuelDeck} from '../release/duelDecks.ts'
import {profile} from '../ai/profile.ts'
import {heroFace} from '../shared/heroFace.ts'
import type {Edits} from '../domain/edits.ts'
import {playable} from '../shared/deckStore.ts'
import type {DeckList} from '../domain/deckBuilder.ts'

export type Local={edits:Edits,lists:DeckList[]}
export function roster(local?:Local){
  const pool=discoveryCatalog(local?.edits??{})
  const decks:DuelDeck[]=releaseDecks(pool)
  if(local)decks.push(...playable(local.lists,pool))
  const names=decks.map(d=>d.id.startsWith('custom-')?'Моя · '+d.name:d.name.split(' · ').at(-1)!)
  const labels=decks.map((d,i)=>({
    name:names.indexOf(names[i])===i?names[i]:names[i]+' · '+(i+1),
    face:heroFace({seat:0,faction:d.faction??'neutral'},0)
  }))
  return {pool,decks,labels,profiles:decks.map(d=>profile(d.cards))}
}
export const standard=roster()
