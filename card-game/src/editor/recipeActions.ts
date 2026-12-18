import {newCreation} from '../domain/effects/creation.ts'
import {creationFields} from './creationFields.ts'
import {sequenceFields} from './sequenceFields.ts'
import type {DrawStep,Step} from '../domain/effects/model.ts'
import {directed} from '../domain/effects/filters.ts'
import {changeTarget,filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

const isHit=(s:Step)=>'action' in s&&s.action==='damage'

export const groups={randomEnemy:'Случайный противник',randomEnemyUnit:'Случайное существо врага',
  enemyUnits:'Все существа врага',allOthers:'Все остальные существа'}

export function draw(ui:Controls,s:DrawStep){
  ui.pick('Из колоды',{deck:'Верхняя карта',spellDeck:'Заклинание',expensiveDeck:'Стоимость от 5 маны'},
    s.target,v=>s.target=v as DrawStep['target'])
  ui.number('Количество карт',s.amount,n=>s.amount=n)
}

export function spellMode(ui:Controls,steps:Step[]){
  const s=steps[0]
  const mode='action' in s&&s.action==='create'?'create':'action' in s&&s.action==='sequence'?'sequence':'action' in s&&s.action==='health'?'health':isHit(s)&&!directed(s)?'auto':'action' in s&&s.action==='draw'?'draw':'aim'
  ui.pick('Тип эффекта',{aim:'Урон или заморозка по цели',create:'Создание и копирование существ',health:'Увеличение здоровья существа',auto:'Урон без выбора цели',draw:'Добор карт',sequence:'Последовательность действий'},mode,v=>{
    const amount='action' in s&&s.action==='damage'?s.amount:3
    if(v==='create'){steps[0]=newCreation();return}
    if(v==='sequence'){
      const aimed='target' in s&&(s.target==='chosenUnit'||s.target==='chosenCharacter')
      const target=aimed&&s.target==='chosenCharacter'?'chosenCharacter':aimed?'chosenUnit':'free'
      const first='action' in s&&s.action==='draw'?{op:'draw' as const,amount:s.amount}:
        'action' in s&&s.action==='health'?{op:'health' as const,amount:s.amount}:
        {op:aimed?'damage' as const:'area' as const,amount}
      steps[0]={action:'sequence',target,steps:[first],...(aimed&&'filter' in s&&s.filter?{filter:s.filter}:{})}
      return
    }
    steps[0]=v==='health'?{action:'health',target:'chosenUnit',amount}:v==='draw'?{action:'draw',target:'deck',amount:1}:
      {action:'damage',target:v==='aim'?'chosenUnit':'enemyUnits',amount}
  })
  if(mode==='aim')return false
  if('action' in s&&s.action==='create'){creationFields(ui,s,next=>steps[0]=next);return true}
  if('action' in s&&s.action==='sequence'){sequenceFields(ui,s);return true}
  if('action' in s&&s.action==='health'){
    filterFields(ui,s)
    ui.number('Текущее и максимальное здоровье',s.amount,n=>s.amount=n)
    return true
  }
  if('action' in s&&s.action==='draw')draw(ui,s)
  if('action' in s&&s.action==='damage'){
    ui.pick('Цель',{...groups,allOthers:'Все существа'},s.target,v=>changeTarget(s,v as keyof typeof groups))
    filterFields(ui,s)
    ui.number('Урон',s.amount,n=>s.amount=n)
  }
  ui.title('Для розыгрыша отпусти карту над полем')
  return true
}
