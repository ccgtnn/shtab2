// Fixed examples for compatibility and low-level rules tests only.
import type {Card} from '../src/domain/cards.ts'
export {trialSupport,trialGraves} from '../src/arena/catalog.ts'
import {deckIds,custom,type CardId,type DeckId} from '../src/domain/catalog.ts'
import {editedCard,owners,type Edits} from '../src/domain/edits.ts'

// Keep the exact card objects registered with the renderer, once per built-in ID.
export function duelDeck(cards:readonly Card[]){
  const library=new Map(cards.map(card=>[card.cardId,card]))
  return deckIds.map(id=>library.get(id)!)
}

// Demo order and copy counts belong to the scenario, not the card library.
const demo:readonly DeckId[]=[
  'wanderer','steelGuard','fireball','voidHunter','spark','bolt','chain',
  'judgment','meteor','tempest','silence','silence','silence','silence',
  'ironWatch','gatekeeper','stoneGiant','spellStone','iceShard','eyra','healer',
  'sergeant','giantHunter','harvestGolem','gateSentinel','riftPredator','risenScout','sporeResonator',
  'packLeader','shellback','voidShard','ombrax','conductor',
]

export function catalog(edits:Edits={},trial?:CardId,requested?:string|null){
  const used=owners(edits)
  const deck=demo.map(id=>editedCard(id,edits,used))
  if(trial&&custom(trial))deck.push(editedCard(trial,edits,used))
  // A token trial must still work if its original summoner was redesigned.
  if(trial&&requested&&requested!==trial&&edits[trial]?.rules){
    const source=deck.find(c=>c.cardId===trial)
    const r=source?.kind==='creature'&&source.abilities?.rattle
    if(source?.kind==='creature'&&!(r&&typeof r==='object'&&r.kind==='summon'&&r.card.cardId===requested)){
      const original=editedCard(trial,{...edits,[trial]:{...edits[trial],rules:undefined}},used)
      if(original.kind==='creature')source.abilities={...source.abilities,rattle:original.abilities?.rattle}
    }
  }
  return deck
}
