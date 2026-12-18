import cards from '../../content/release1/cards.json' with {type:'json'}
import blocks from '../../content/release1/blocks.json' with {type:'json'}
import recipes from '../../content/release1/recipes.json' with {type:'json'}
import {validRecipe} from '../domain/effects/validate.ts'
import {editorRules} from '../domain/effects/legacy.ts'
import {archetypes,factionNames,rarities} from '../domain/factions.ts'
import type {Edit} from '../domain/edits.ts'

export {cards,blocks}
function key<T extends string>(labels:Record<T,string>,label:string){
  const id=(Object.keys(labels) as T[]).find(k=>labels[k]===label)
  if(!id)throw Error('Неизвестное значение '+label)
  return id
}
export function prototypeFor(c:typeof cards[number]):Edit|undefined{
  if(c.needs.length||c.type!=='Существо'||!c.stats)return
  const recipe=recipes[c.id as keyof typeof recipes]
  if(!validRecipe(recipe))return
  const [attack,health]=c.stats.split('/').map(Number)
  const faction=c.faction==='Нейтральные'?'neutral':key(factionNames,c.faction)
  const archetype=faction==='neutral'?'shared':key(archetypes,c.archetype)
  const rules=editorRules({kind:'creature',attack,health,name:c.name,cost:c.cost,description:'',art:'placeholder'},recipe)
  return {releaseId:c.id,name:c.name,template:'blank',attack,health,cost:c.cost,
    faction,archetype,rarity:key(rarities,c.rarity),rules}
}
