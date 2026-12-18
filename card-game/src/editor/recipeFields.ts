import {changeTarget,filterFields} from './targetFilters.ts'
import {creature} from './creatureFields.ts'
import {spellMode} from './recipeActions.ts'
import type {Recipe,Step} from '../domain/effects/model.ts'
import {controls,type Controls} from './recipeControls.ts'

function spell(ui:Controls,steps:Step[]){
  const root=steps[0]
  const any='target' in root&&root.target==='chosenCharacter'
  const simple='action' in root&&root.action==='damage'
  ui.title('При розыгрыше')
  if(spellMode(ui,steps))return
  ui.pick('Цель',simple?{unit:'Существо',any:'Любой персонаж'}:{unit:'Существо'},
    any?'any':'unit',v=>{
      if(!simple)return
      changeTarget(root,v==='any'?'chosenCharacter':'chosenUnit')
    })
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
    if(depth===0&&!any&&!(simple&&root.filter))ui.pick('Условие',{none:'Без условия',frozen:'Цель заморожена'},'none',()=>{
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
  if(simple)filterFields(ui,root)
}


export function recipeFields(panel:HTMLElement,initial:Recipe,commit:(r:Recipe)=>void){
  const draft=structuredClone(initial)
  // Older editors could emit several blocks for the same trigger.
  for(const when of ['enter','selfDamaged']){
    const same=draft.effects.filter(e=>e.when===when)
    const steps=same.flatMap(e=>e.steps)
    if(same.length<2||steps.length>8)continue
    same[0].steps=steps
    draft.effects=draft.effects.filter(e=>e.when!==when||e===same[0])
  }
  const save=()=>commit(structuredClone(draft))
  const ui=controls(panel,()=>{draw();save()},save)
  function draw(){
    const top=panel.querySelector('article:not([hidden])')?.scrollTop??0
    panel.replaceChildren()
    const first=draft.effects[0]
    if(first?.when==='play')spell(ui,first.steps)
    else creature(ui,draft)
    const page=panel.querySelector('article:not([hidden])')
    if(page)page.scrollTop=top
  }
  draw()
}
