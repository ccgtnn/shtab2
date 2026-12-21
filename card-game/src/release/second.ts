import {flawless} from './flawless.ts'
import {cult} from './cult.ts'
import {mirage} from './mirage.ts'
import {growth} from './growth.ts'
import {sun} from './sun.ts'
import {secondCatalog} from '../domain/release2.ts'
import {baseCard,type Edits} from '../domain/edits.ts'
import {supported} from '../domain/effects/runtime.ts'
import type {Recipe} from '../domain/effects/model.ts'
import {paths,rarities,type Rarity} from '../domain/factions.ts'

type Entry={art:typeof secondCatalog[number]['row'][0],rarity:Rarity,recipe:Recipe,visual?:'spark'|'bolt'|'fireball'}

// Explicit opt-in only. Preview text is never parsed into effects.
export function compileSecond(entries:readonly Entry[]){
  const edits:Edits={}
  const active=new Set<string>()
  for(const {art,rarity,recipe,visual} of entries){
    const source=secondCatalog.find(c=>c.row[0]===art)
    if(!source||active.has(art))throw Error('Неизвестная или повторная карта · '+art)
    const {id,releaseId,row}=source
    const [,faction,kind,name,cost,stats,,legend,archetype]=row
    if(cost===null||!Object.hasOwn(paths(faction),archetype)||!Object.hasOwn(rarities,rarity)||
      legend!==(rarity==='legendary'))throw Error('Некорректные данные · '+art)
    const template=kind==='spell'?visual??'spark':kind==='weapon'?'weapon':'blank'
    const [attack,value]=stats.split('/').map(Number)
    if(kind!=='spell'&&(!/^\d+\/\d+$/.test(stats)||!value))throw Error('Характеристики · '+art)
    const numbers=kind==='spell'?{}:kind==='weapon'?{attack,durability:value}:{attack,health:value}
    edits[id]={releaseId,faction,archetype,name,cost,rarity,template,recipe,...numbers}
    if(!supported(baseCard(id,edits),recipe))throw Error('Неподдерживаемый рецепт · '+art)
    active.add(art)
  }
  return {edits,active}
}

export const second=compileSecond([...sun,...growth,...mirage,...cult,...flawless])

// Playable outside the deck. Keep their artwork accessible in the collection.
export const activeExtras=new Set<string>(['vb2-sun-21','vb2-sun-22','vb2-sun-23','vb2-growth-21','vb2-growth-22','vb2-growth-23','vb2-mirage-21','vb2-mirage-22','vb2-mirage-23','vb2-mirage-24',
  'vb2-cult-21','vb2-cult-22','vb2-cult-23','vb2-cult-24','vb2-cult-25',
  'vb2-flawless-21','vb2-flawless-22','vb2-flawless-23','vb2-flawless-24','vb2-flawless-25','vb2-flawless-26'])
