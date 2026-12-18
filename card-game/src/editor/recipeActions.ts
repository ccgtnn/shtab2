import type {DrawStep,Recipe,Step} from '../domain/effects/model.ts'
import {directed} from '../domain/effects/filters.ts'
import {changeTarget,filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

const isHit=(s:Step)=>'action' in s&&s.action==='damage'

const groups={randomEnemy:'Случайный противник',randomEnemyUnit:'Случайное существо врага',
  enemyUnits:'Все существа врага',allOthers:'Все остальные существа'}

function draw(ui:Controls,s:DrawStep){
  ui.pick('Из колоды',{deck:'Верхняя карта',spellDeck:'Заклинание',expensiveDeck:'Стоимость от 5 маны'},
    s.target,v=>s.target=v as DrawStep['target'])
  ui.number('Количество карт',s.amount,n=>s.amount=n)
}

export function spellMode(ui:Controls,steps:Step[]){
  const s=steps[0]
  const mode=isHit(s)&&!directed(s)?'auto':'action' in s&&s.action==='draw'?'draw':'aim'
  ui.pick('Способ розыгрыша',{aim:'Выбор цели',auto:'Урон без выбора цели',draw:'Добор карт'},mode,v=>{
    const amount='action' in s&&s.action==='damage'?s.amount:3
    steps[0]=v==='draw'?{action:'draw',target:'deck',amount:1}:
      {action:'damage',target:v==='aim'?'chosenUnit':'enemyUnits',amount}
  })
  if(mode==='aim')return false
  if('action' in s&&s.action==='draw')draw(ui,s)
  if('action' in s&&s.action==='damage'){
    ui.pick('Цель',{...groups,allOthers:'Все существа'},s.target,v=>s.target=v as keyof typeof groups)
    ui.number('Урон',s.amount,n=>s.amount=n)
  }
  ui.title('Для розыгрыша отпусти карту над полем')
  return true
}

export function creatureBlock(ui:Controls,r:Recipe,e:Recipe['effects'][number],i:number){
  const {steps,when}=e
  const otherEntry=r.effects.some(x=>x!==e&&x.when==='enter')
  const anotherHit=r.effects.some(x=>x!==e&&x.steps.some(isHit))
  const events:Record<string,string>={}
  if(!anotherHit)events.enter='Боевой клич'
  if(steps.every(s=>'action' in s&&s.action==='armor'))events.selfDamaged='При получении урона'
  if(steps.length===1&&!r.effects.some(x=>x!==e&&x.when==='death'))events.death='Предсмертный хрип'
  ui.title('Блок '+(i+1))
  ui.pick('Событие',events,when,v=>{
    e.when=v as typeof when
    if(v==='death'&&!('action' in steps[0]&&steps[0].action==='draw'))steps[0]={action:'draw',target:'deck',amount:1}
  })
  steps.forEach((s,j)=>{
    if('if' in s||s.action==='freeze')return
    const amount=s.amount
    const value=typeof amount==='number'?amount:amount.factor
    const actions:Record<string,string>=when==='death'?{draw:'Добор карт'}:{armor:'Броня своему герою'}
    if(when==='enter'){
      Object.assign(actions,{heal:'Лечение своего героя',count:'Лечение по числу врагов',draw:'Добор карт'})
      if(!otherEntry&&steps.length===1)actions.damage='Нанести урон'
    }
    ui.pick(j?'Затем':'Действие',actions,typeof amount==='number'?s.action:'count',v=>{
      if(v==='draw')steps[j]={action:'draw',target:'deck',amount:1}
      else if(v==='damage')steps[j]={action:'damage',target:'enemyUnits',amount:value}
      else steps[j]=v==='armor'?{action:'armor',target:'ownHero',amount:value}:
        {action:'heal',target:'ownHero',amount:v==='heal'?value:{count:'enemyUnits',factor:value,cap:12}}
    })
    if(s.action==='draw')draw(ui,s)
    else if(s.action==='damage'){
      const choices:Record<string,string>={chosenUnit:'Выбранное существо',chosenCharacter:'Выбранный персонаж',...groups}
      ui.pick('Цель',choices,s.target,v=>changeTarget(s,v as typeof s.target))
      if(directed(s))filterFields(ui,s)
      ui.number('Урон',s.amount,n=>s.amount=n)
    }else if(typeof amount==='number')ui.number(s.action==='armor'?'Броня':'Лечение',amount,n=>s.amount=n)
    else{
      ui.number('За каждое вражеское существо',amount.factor,n=>amount.factor=n)
      ui.number('Предел лечения',amount.cap,n=>amount.cap=n)
    }
    if(steps.length>1)ui.button('Убрать действие',()=>steps.splice(j,1))
  })
  if(steps.length<8&&when==='enter'&&!steps.some(isHit))ui.button('+ Затем',()=>steps.push({action:'heal',target:'ownHero',amount:2}))
  if(r.effects.length>1)ui.button('Удалить блок '+(i+1),()=>r.effects.splice(i,1))
}
