import type {Recipe,Step} from '../domain/effects/model.ts'
import {controls,type Controls} from './recipeControls.ts'

function spell(ui:Controls,steps:Step[]){
  const root=steps[0]
  const any='target' in root&&root.target==='chosenCharacter'
  const simple='action' in root&&root.action==='damage'
  ui.title('Розыгрыш заклинания')
  ui.pick('Цель',simple?{unit:'Существо',any:'Любой персонаж'}:{unit:'Существо'},
    any?'any':'unit',v=>{if(simple)root.target=v==='any'?'chosenCharacter':'chosenUnit'})
  function branch(list:Step[],depth:number){
    const step=list[0]
    if('if' in step){
      if(depth===0)ui.pick('Условие',{frozen:'Цель заморожена',yes:'Оставить только «Да»',no:'Оставить только «Нет»'},
        'frozen',v=>list[0]=v==='yes'?step.then[0]:step.else[0])
      ui.title('Да · цель заморожена')
      branch(step.then,depth+1)
      ui.title('Нет · без заморозки')
      branch(step.else,depth+1)
      ui.button('Поменять ветки местами',()=>{[step.then,step.else]=[step.else,step.then]})
      return
    }
    if(depth===0&&!any)ui.pick('Условие',{none:'Без условия',frozen:'Цель заморожена'},'none',()=>{
      const freeze:Step={action:'freeze',target:'chosenUnit'}
      const damage:Step={action:'damage',target:'chosenUnit',amount:3}
      list[0]={if:'chosenFrozen',then:[step.action==='damage'?step:damage],else:[freeze]}
    })
    ui.pick('Действие',any?{damage:'Нанести урон'}:{damage:'Нанести урон',freeze:'Заморозить'},step.action,v=>{
      list[0]=v==='damage'?{action:'damage',target:'chosenUnit',amount:3}:{action:'freeze',target:'chosenUnit'}
    })
    if(step.action==='damage')ui.number('Урон',step.amount,n=>step.amount=n)
  }
  branch(steps,0)
}

function creature(ui:Controls,r:Recipe){
  ui.pick('Ключевое слово',{none:'Без ключевого слова',taunt:'Провокация'},r.keywords[0]??'none',
    v=>r.keywords=v==='taunt'?['taunt']:[])
  r.effects.forEach((effect,i)=>{
    const steps=effect.steps
    ui.title('Блок '+(i+1)+' · свой герой')
    const armorOnly=steps.every(s=>'action' in s&&s.action==='armor')
    ui.pick('Событие',armorOnly?{enter:'Боевой клич',selfDamaged:'При получении урона'}:{enter:'Боевой клич'},
      effect.when,v=>effect.when=v==='enter'?'enter':'selfDamaged')
    steps.forEach((s,j)=>{
      if('if' in s||s.action==='freeze')return
      const amount=s.amount
      const value=typeof amount==='number'?amount:amount.factor
      ui.pick(j?'Затем':'Действие',effect.when==='enter'?
        {armor:'Дать броню',heal:'Вылечить',count:'Лечить по числу врагов'}:{armor:'Дать броню'},
        typeof amount==='number'?s.action:'count',v=>{
          steps[j]=v==='armor'?{action:'armor',target:'ownHero',amount:value}:
            {action:'heal',target:'ownHero',amount:v==='heal'?value:{count:'enemyUnits',factor:value,cap:12}}
        })
      if(typeof amount==='number')ui.number(s.action==='armor'?'Броня':'Лечение',amount,n=>s.amount=n)
      else{
        ui.number('За каждое вражеское существо',amount.factor,n=>amount.factor=n)
        ui.number('Предел лечения',amount.cap,n=>amount.cap=n)
      }
      if(steps.length>1)ui.button('Убрать действие',()=>steps.splice(j,1))
    })
    if(steps.length<8&&effect.when==='enter')ui.button('+ Затем',()=>steps.push({action:'heal',target:'ownHero',amount:2}))
    if(r.effects.length>1)ui.button('Удалить блок '+(i+1),()=>r.effects.splice(i,1))
  })
  if(r.effects.length<8)ui.button('+ Добавить событие',()=>r.effects.push({when:'selfDamaged',steps:[{action:'armor',target:'ownHero',amount:2}]}))
}

export function recipeFields(panel:HTMLElement,initial:Recipe,commit:(r:Recipe)=>void){
  const draft=structuredClone(initial)
  const save=()=>commit(structuredClone(draft))
  const ui=controls(panel,()=>{draw();save()},save)
  function draw(){
    panel.replaceChildren()
    const first=draft.effects[0]
    if(first.when==='play')spell(ui,first.steps)
    else creature(ui,draft)
  }
  draw()
}
