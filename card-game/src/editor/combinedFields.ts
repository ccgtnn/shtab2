import {ritualFields,initialRitual} from './ritualFields.ts'
import {isRitual} from '../domain/effects/rituals.ts'
import type {Combined} from '../domain/effects/combined.ts'
import {templates} from '../domain/effects/creation.ts'
import type {Controls} from './recipeControls.ts'

export function initialCombined(action:Combined['action']):Combined{
  switch(action){
    case 'ashDraw':return {action,target:'free',amount:1}
    case 'soldierDraw':return {action,target:'free',amount:3}
    case 'drawByAttack':return {action,target:'free',amount:3,attack:1}
    case 'prey':return {action,target:'chosenUnit',amount:1}
    case 'markVolley':return {action,target:'free',amount:1}
    case 'weaponBuff':return {action,target:'free',amount:2}
    case 'heroBoost':return {action,target:'free',amount:1,armor:1}
    case 'damageChoice':return {action,target:'chosenUnit',amount:3,alternate:1,draw:1}
    case 'damageSpawn':return {action,target:'free',amount:2,template:'recruit'}
    case 'destroySpawn':return {action,target:'chosenUnit',amount:2,template:'recruit'}
    default:return initialRitual(action)
  }
}
export function combinedFields(ui:Controls,s:Combined){
  if(isRitual(s))return ritualFields(ui,s)
  switch(s.action){
    case 'ashDraw':ui.number('Базовый добор',s.amount,v=>s.amount=v,1,10);break
    case 'soldierDraw':ui.number('Предел добора',s.amount,v=>s.amount=v,1,10);break
    case 'drawByAttack':
      ui.number('Точная атака',s.attack,v=>s.attack=v,0)
      ui.number('Предел добора',s.amount,v=>s.amount=v,1,10)
      break
    case 'prey':ui.number('Взять карт',s.amount,v=>s.amount=v,1,10);break
    case 'markVolley':ui.number('Урон до Метки',s.amount,v=>s.amount=v);break
    case 'weaponBuff':ui.number('Прибавка к атаке',s.amount,v=>s.amount=v);break
    case 'heroBoost':
      ui.number('Атака до конца хода',s.amount,v=>s.amount=v)
      ui.number('Броня',s.armor,v=>s.armor=v)
      break
    case 'damageChoice':
      ui.number('Урон без добора',s.amount,v=>s.amount=v)
      ui.number('Урон с добором',s.alternate,v=>s.alternate=v)
      ui.number('Количество карт',s.draw,v=>s.draw=v,1,10)
      break
    case 'damageSpawn':case 'destroySpawn':
      ui.pick('Призываемое существо',Object.fromEntries(Object.entries(templates).map(([k,t])=>[k,t.name])),s.template,v=>s.template=v)
      if(s.action==='destroySpawn')ui.number('Существ на стороне цели',s.amount,v=>s.amount=v,1,7)
      else ui.number('Урон всем вражеским существам',s.amount,v=>s.amount=v)
  }
}
