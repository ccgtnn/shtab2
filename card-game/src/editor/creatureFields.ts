import {passiveFields} from './passiveFields.ts'
import {keywords} from '../domain/abilityBuilder.ts'
import type {Recipe,Step,Trigger} from '../domain/effects/model.ts'
import {directed} from '../domain/effects/filters.ts'
import {changeTarget,filterFields} from './targetFilters.ts'
import {draw,groups} from './recipeActions.ts'
import type {Controls} from './recipeControls.ts'

const triggers={enter:'Боевой клич',death:'Предсмертный хрип',selfDamaged:'При получении урона'}
type EventKey=keyof typeof triggers
const keys=Object.keys(keywords) as Recipe['keywords']
const actions={
  armor:'Дать броню герою',heal:'Лечить своего героя',draw:'Взять карты',
  count:'Лечить за каждого врага',targetHeal:'Лечить персонажа',damage:'Нанести урон'
}
function make(key:string,when:Trigger,n=1):Step{
  switch(key){
    case 'draw':return {action:'draw',target:'deck',amount:1}
    case 'damage':return {action:'damage',target:when==='death'?'randomEnemy':'chosenUnit',amount:n}
    case 'count':return {action:'heal',target:'ownHero',amount:{count:'enemyUnits',factor:n,cap:12}}
    case 'targetHeal':return {action:'heal',target:'chosenCharacter',amount:n}
    case 'heal':return {action:'heal',target:'ownHero',amount:n}
    default:return {action:'armor',target:'ownHero',amount:n}
  }
}
function finalStep(s?:Step){
  return s&&'action' in s&&(s.action==='damage'||s.target==='chosenCharacter')
}
function options(when:EventKey,last:boolean):Record<string,string>{
  if(when==='selfDamaged')return {armor:actions.armor}
  const {armor,heal,draw,count}=actions
  if(when==='death')return {armor,heal,draw,damage:'Урон случайному врагу'}
  return last?actions:{armor,heal,draw,count}
}
function fields(ui:Controls,when:EventKey,steps:Step[],lastBlock:boolean,remove:()=>void){
  const locked=when==='enter'&&finalStep(steps.at(-1))
  steps.forEach((s,i)=>{
    if('if' in s||s.action==='freeze')return
    const n=s.amount
    const key=typeof n!=='number'?'count':s.target==='chosenCharacter'&&s.action==='heal'?'targetHeal':s.action
    ui.pick(i?'Затем · '+(i+1):'Действие',options(when,lastBlock&&i===steps.length-1),key,
      v=>steps[i]=make(v,when,typeof n==='number'?n:n.factor))
    if(s.action==='draw')draw(ui,s)
    else if(s.action==='damage'){
      if(when==='enter')ui.pick('Цель',{chosenUnit:'Выбранное существо',chosenCharacter:'Выбранный персонаж',...groups},
        s.target,v=>changeTarget(s,v as typeof s.target))
      ui.number('Урон',s.amount,x=>s.amount=x)
      if(directed(s))filterFields(ui,s)
    }else if(typeof n==='number')ui.number(s.action==='armor'?'Броня':'Лечение',n,x=>s.amount=x)
    else{
      ui.number('За каждого врага',n.factor,x=>n.factor=x)
      ui.number('Предел лечения',n.cap,x=>n.cap=x)
    }
    ui.tools(i>0&&!(locked&&i===steps.length-1)?()=>{
      const prev=steps[i-1]
      steps[i-1]=s
      steps[i]=prev
    }:undefined,()=>{
      steps.splice(i,1)
      if(!steps.length)remove()
    })
  })
  if(steps.length<8)ui.pick(locked?'Добавить перед последним действием':'Добавить действие',
    {'':'＋ Выбрать действие',...options(when,lastBlock&&!locked)},'',key=>{
      if(key)steps.splice(steps.length-(locked?1:0),0,make(key,when))
    })
}

export function creature(ui:Controls,r:Recipe){
  ui.page('keywords','Ключевые слова',r.keywords.length,'Можно выбрать несколько. Рывок и Натиск заменяют друг друга.',()=>{
    ui.checks(keys.map(key=>({label:keywords[key],active:r.keywords.includes(key),toggle(){
      const conflict=key==='charge'?'rush':key==='rush'?'charge':undefined
      if(r.keywords.includes(key))r.keywords=r.keywords.filter(k=>k!==key)
      else r.keywords=[...r.keywords.filter(k=>k!==conflict),key]
    }})))
  })
  passiveFields(ui,r)
  const hints={
    enter:'Срабатывает при розыгрыше из руки. Урон или лечение выбранной цели завершает цепочку.',
    death:'После гибели существа действия выполняются по порядку.',
    selfDamaged:'Каждый раз, когда существо получает урон, его герой получает броню.'
  }
  for(const when of Object.keys(triggers) as EventKey[]){
    const blocks=r.effects.filter(e=>e.when===when)
    ui.page(when,triggers[when],blocks.reduce((n,e)=>n+e.steps.length,0),hints[when],()=>{
      if(!blocks.length){
        if(r.effects.length===8){ui.title('Достигнут предел в 8 блоков');return}
        ui.pick('Добавить действие',{'':'＋ Выбрать действие',...options(when,true)},'',key=>{
          if(key)r.effects.push({when,steps:[make(key,when)]})
        })
      }
      for(const block of blocks)fields(ui,when,block.steps,block===blocks.at(-1),()=>r.effects.splice(r.effects.indexOf(block),1))
    })
  }
}
