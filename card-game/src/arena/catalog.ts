import {custom,type CardId,type DeckId} from '../domain/catalog.ts'
import {editedCard,owners,type Edits} from '../domain/edits.ts'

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
