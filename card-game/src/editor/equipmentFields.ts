import {gearText,unitRules,weaponRules,type GearRule} from '../domain/effects/equipment.ts'
import type {CreatureRecipe} from '../domain/effects/model.ts'
import type {Controls} from './recipeControls.ts'

export function equipmentFields(ui:Controls,draft:CreatureRecipe,weapon:boolean){
  const rows=draft.equipment??[]
  const options=weapon?weaponRules:unitRules
  ui.page('equipment','Оружие',rows.length,weapon?
    'Герой может атаковать сразу. Каждый удар тратит 1 прочность. Последний удар тоже активирует способности.':
    'Добавьте условие, боевой клич или реакцию на атаку героя и поломку оружия.',()=>{
    rows.forEach((s,i)=>{
      ui.group('gear',()=>gearText(s),true,()=>{
        ui.pick('Эффект',options,s.kind,v=>s.kind=v as GearRule['kind'])
        ui.number(s.kind==='excess'?'Броня за единицу урона':s.kind==='scrap'||s.kind==='inspire'?'Атака и здоровье':s.kind==='trophy'||s.kind==='repair'||s.kind==='sabotage'?'Прочность':'Атака',s.amount,v=>s.amount=v)
        ui.tools(i?()=>{rows.splice(i-1,0,...rows.splice(i,1))}:undefined,()=>{
          rows.splice(i,1)
          if(!rows.length)delete draft.equipment
        })
      },s)
    })
    if(rows.length<6)ui.button('＋ Добавить эффект оружия',()=>{
      draft.equipment=rows
      rows.push({kind:weapon?'kill':'armed',amount:1})
    })
  })
}
