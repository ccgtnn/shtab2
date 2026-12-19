import {parseDecks,checkDeck,type DeckList} from '../domain/deckBuilder.ts'
import type {Card} from '../domain/cards.ts'
import type {DuelDeck} from '../release/duelDecks.ts'

const key='voidbreakers.decks.v1'
export function readDecks(){
  const raw=localStorage.getItem(key)
  return {raw,decks:parseDecks(raw??'[]')}
}
export function saveDecks(decks:DeckList[],previous:string|null){
  if(localStorage.getItem(key)!==previous)throw Error('Колоды изменены в другой вкладке. Экспортируйте правки и обновите страницу.')
  const raw=JSON.stringify(decks)
  localStorage.setItem(key,raw)
  return raw
}
export function playable(decks:DeckList[],library:readonly Card[]):DuelDeck[]{
  return decks.flatMap(d=>{
    const result=checkDeck(d,library)
    return result.ready?[{id:d.id,name:d.name,faction:d.faction,cards:result.cards}]:[]
  })
}
