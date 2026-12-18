import type {Recipe,Step} from '../domain/effects/model.ts'

export function recipeFields(panel:HTMLElement,initial:Recipe,commit:(r:Recipe)=>void){
  const draft=structuredClone(initial)
  panel.replaceChildren()
  function title(text:string){
    const h=document.createElement('h3')
    h.textContent=text
    panel.append(h)
  }
  function number(label:string,value:number,set:(n:number)=>void){
    const row=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input')
    name.textContent=label
    row.className='amount'
    input.type='number'
    input.min='1'
    input.max='99'
    input.required=true
    input.value=String(value)
    input.oninput=()=>{
      if(input.validity.valid)set(input.valueAsNumber)
      if(!panel.querySelector(':invalid'))commit(structuredClone(draft))
    }
    row.append(name,input)
    panel.append(row)
  }
  function fields(s:Step){
    if('if' in s){
      title('Если цель заморожена')
      s.then.forEach(fields)
      title('Иначе')
      s.else.forEach(fields)
    }else if(s.action==='freeze')title('Заморозить существо')
    else if(typeof s.amount==='number'){
      const label=s.action==='armor'?'Броня героя':s.action==='heal'?'Лечение героя':
        s.target==='chosenCharacter'?'Урон любому персонажу':'Урон существу'
      number(label,s.amount,n=>s.amount=n)
    }else{
      const amount=s.amount
      number('Лечение за вражеское существо',amount.factor,n=>amount.factor=n)
      number('Предел лечения',amount.cap,n=>amount.cap=n)
    }
  }
  for(const effect of draft.effects){
    title(effect.when==='play'?'Розыгрыш заклинания':effect.when==='enter'?'Боевой клич':'При получении урона')
    effect.steps.forEach(fields)
  }
}
