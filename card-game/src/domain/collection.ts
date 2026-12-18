import {events} from './effects/events.ts'
import {keywords,toRules,type Rules} from './abilityBuilder.ts'
import {editedCard,owners,searchCards,type Edits} from './edits.ts'

export const abilities={firstPrice:'Цена первой карты',equipment:"Связь с оружием",...events,...keywords,cry:'Боевой клич',rattle:'Предсмертный хрип',aura:'Аура',armor:'Броня',spellPower:'Урон от заклинаний',selfDamaged:'При получении урона'}
export type Filters=Partial<Record<'faction'|'archetype'|'school'|'rarity'|'mana'|'tribe'|'ability'|'sort',string>>
const names=new Intl.Collator('ru',{numeric:true,sensitivity:'base'})

export function collection(edits:Edits,query:string,group:string,filters:Filters){
  const ids=searchCards(edits,query,group)
  if(!Object.values(filters).some(Boolean))return ids
  const used=owners(edits)
  const rows=ids.map(id=>({id,card:editedCard(id,edits,used)})).filter(({card:c})=>{
    for(const key of ['faction','archetype','rarity'] as const)if(filters[key]&&filters[key]!==c[key])return false
    if(filters.school&&(c.kind!=='spell'||filters.school!==(c.school??'none')))return false
    if(filters.mana&&filters.mana!==String(c.cost))return false
    if(filters.tribe&&(c.kind!=='creature'||c.tribe!==filters.tribe))return false
    if(filters.ability==='firstPrice')return c.recipe?.version===3&&!!c.recipe.firstPrice
    if(filters.ability==='equipment')return c.recipe?.version===3&&!!c.recipe.equipment?.length
    if(filters.ability){
      const trigger=filters.ability==='cry'?'enter':filters.ability==='rattle'?'death':filters.ability
      const gear=c.recipe?.version===3?c.recipe.equipment:undefined
      const matches=trigger==='enter'&&gear?.some(s=>s.kind==='repair'||s.kind==='sabotage')||
        filters.ability==='aura'&&c.recipe?.auras?.length||trigger&&c.recipe?.effects.some(e=>e.when===trigger)
      if(c.kind!=='creature'||(!matches&&!toRules(c)[filters.ability as keyof Rules]))return false
    }
    return true
  })
  if(filters.sort==='name')rows.sort((a,b)=>names.compare(a.card.name,b.card.name))
  if(filters.sort==='mana'||filters.sort==='expensive'){
    const sign=filters.sort==='mana'?1:-1
    rows.sort((a,b)=>sign*(a.card.cost-b.card.cost))
  }
  return rows.map(row=>row.id)
}
