import {library,inGroup} from '../release/library.ts'
import {allIds,editedCard,owners,type Edits} from '../domain/edits.ts'

// Same stable IDs and overrides as the editor. Keep this pool separate from both decks.
export function discoveryCatalog(saved:Edits){
  const edits=library(saved),used=owners(edits)
  return allIds(edits).filter(id=>inGroup(id,'all',edits))
    .map(id=>editedCard(id,edits,used)).filter(card=>!card.token)
}
