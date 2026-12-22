import {reinforcementEdits} from './reinforcements.ts'
import {second} from './second.ts'
import {custom,type CardId} from '../domain/catalog.ts'
import type {Edits} from '../domain/edits.ts'
import {cards,prototypeFor} from './prototypes.ts'

// Overlay local changes on stable release IDs. Untouched prototypes stay out of saves.
export const originals:Edits={}
for(const card of cards){
  const edit=prototypeFor(card)
  if(edit)originals[`VB-B2000${card.id.slice(-3)}`]=edit
}
Object.assign(originals,second.edits,reinforcementEdits)
export const firstPrototype=(Object.keys(originals) as CardId[]).find(id=>originals[id]?.template==='blank')!
export function library(saved:Edits):Edits{
  return {...originals,...saved}
}
export function changed(id:CardId,edits:Edits){
  return !!edits[id]&&edits[id]!==originals[id]
}
export function localEdits(edits:Edits,trial?:CardId):Edits{
  return Object.fromEntries(Object.entries(edits).filter(([id])=>id===trial||changed(id as CardId,edits)))
}
export function inGroup(id:CardId,group:string,edits:Edits){
  if(group==='archive')return !custom(id)
  if(group==='changed')return changed(id,edits)
  if(group==='release')return !!originals[id]
  return custom(id)&&(group!=='custom'||!originals[id])
}
