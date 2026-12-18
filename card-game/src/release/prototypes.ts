import cards from '../../content/release1/cards.json' with {type:'json'}
import blocks from '../../content/release1/blocks.json' with {type:'json'}
import recipes from '../../content/release1/recipes.json' with {type:'json'}
import {supported} from '../domain/effects/runtime.ts'
import {baseCard} from '../domain/edits.ts'
import {validRecipe} from '../domain/effects/validate.ts'
import {editorRules} from '../domain/effects/legacy.ts'
import {archetypes,factionNames,rarities} from '../domain/factions.ts'
import type {Edit} from '../domain/edits.ts'

export {cards,blocks}
const visuals:Record<string,'spark'|'bolt'|'fireball'>={'VB2-002':'spark','VB2-043':'bolt','VB2-046':'spark','VB2-021':'spark','VB2-041':'bolt','VB2-042':'fireball'}
function key<T extends string>(labels:Record<T,string>,label:string){
  const id=(Object.keys(labels) as T[]).find(k=>labels[k]===label)
  if(!id)throw Error('Неизвестное значение '+label)
  return id
}
export function prototypeFor(c:typeof cards[number]):Edit|undefined{
  if(c.needs.length)return
  const recipe=recipes[c.id as keyof typeof recipes]
  if(!validRecipe(recipe))return
  const faction=c.faction==='Нейтральные'?'neutral':key(factionNames,c.faction)
  const archetype=faction==='neutral'?'shared':key(archetypes,c.archetype)
  const meta={releaseId:c.id,name:c.name,cost:c.cost,faction,archetype,rarity:key(rarities,c.rarity)}
  if(c.type==='Заклинание'||c.type==='Секрет'){
    const template=visuals[c.id]??'spark'
    if(!template||!supported(baseCard(template,{}),recipe))return
    return {...meta,template,school:c.id==='VB2-043'?'ice':template==='fireball'||archetype==='flame'?'fire':archetype==='ice'?'ice':undefined,recipe}
  }
  if(c.type==='Оружие'&&c.stats){
    const [attack,durability]=c.stats.split('/').map(Number)
    const weapon={kind:'weapon' as const,cardId:c.id,attack,durability,name:c.name,cost:c.cost,description:'',art:'placeholder'}
    if(supported(weapon,recipe))return {...meta,template:'weapon',attack,durability,recipe}
    return
  }
  if(c.type!=='Существо'||!c.stats)return
  const [attack,health]=c.stats.split('/').map(Number)
  const base={kind:'creature' as const,attack,health,name:c.name,cost:c.cost,description:'',art:'placeholder'}
  return {...meta,template:'blank',attack,health,...(supported(base,recipe)?{recipe}:{rules:editorRules(base,recipe)})}
}
