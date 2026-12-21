import {tribes} from '../domain/abilityBuilder.ts'
import {templates} from '../domain/effects/creation.ts'
import type {Ritual} from '../domain/effects/rituals.ts'
import type {Controls} from './recipeControls.ts'

export function initialRitual(action:Ritual['action']):Ritual{
  switch(action){
    case 'summonQuest':return {action,target:'free',tribe:'tentacle',amount:8,reward:'sleeper'}
    case 'skipDraw':case 'sacrificeDraw':return {action,target:'chosenUnit',amount:1}
    case 'hurtSpawn':return {action,target:'free',amount:3,count:2,template:'tentacle'}
    case 'destroyShuffle':return {action,target:'chosenUnit',amount:3,insert:'nightmare'}
    case 'hurtBuff':case 'killHeal':return {action,target:'chosenUnit',amount:2,value:2}
    default:return {action,target:'free',amount:3}
  }
}
export function ritualFields(ui:Controls,s:Ritual){
  switch(s.action){
    case 'summonQuest':
      ui.pick('Тип существ',tribes,s.tribe,v=>s.tribe=v as typeof s.tribe)
      ui.number('Сколько призвать',s.amount,v=>s.amount=v)
      ui.note('Награда — Спящий, Пожиратель миров')
      return
    case 'hurtSpawn':
      ui.pick('Существо',Object.fromEntries(Object.entries(templates).map(([k,t])=>[k,t.name])),s.template,v=>s.template=v)
      ui.number('Количество',s.count,v=>s.count=v,1,7)
      break
    case 'skipDraw':case 'sacrificeDraw':case 'pickTop':case 'destroyShuffle':
      ui.number(s.action==='destroyShuffle'?'Кошмаров':s.action==='pickTop'?'Показать карт':'Взять карт',s.amount,v=>s.amount=v,1,10)
      return
    case 'killHeal':case 'hurtBuff':
      ui.number(s.action==='killHeal'?'Лечение':'Атака и здоровье',s.value,v=>s.value=v)
  }
  ui.number('Урон',s.amount,v=>s.amount=v)
}
