import {anchors,motions,tints,sounds,durations,maxSteps,type PlayStep} from '../domain/playFx.ts'
import type {Edit} from '../domain/edits.ts'

export function playFields(root:HTMLElement,commit:(edit:Edit)=>void){
  let index=0
  return (steps:PlayStep[])=>{
    root.replaceChildren()
    index=Math.max(0,Math.min(index,steps.length-1))
    const row=document.createElement('div')
    root.append(row)
    function button(label:string,click:()=>void,disabled=false){
      const b=document.createElement('button')
      b.textContent=label
      b.disabled=disabled
      b.onclick=click
      row.append(b)
      return b
    }
    function save(next:PlayStep[]){
      commit({playFx:next.length?next:undefined})
    }
    steps.forEach((_,i)=>{
      button(String(i+1),()=>playFieldsAt(i)).setAttribute('aria-pressed',String(index===i))
    })
    function playFieldsAt(i:number){
      index=i
      for(const [n,b] of Array.from(row.children).slice(0,steps.length).entries())b.setAttribute('aria-pressed',String(n===i))
      for(const field of root.querySelectorAll('select'))field.value=String(steps[i][field.name as keyof PlayStep]??'hero')
      left.disabled=i===0
      right.disabled=i===steps.length-1
    }
    button(steps.length?'+ Шаг':'+ Добавить шаг',()=>{
      index=steps.length
      save([...steps,{motion:'nova',sound:'rise',tint:'ice',ms:600}])
    },steps.length>=maxSteps)
    if(!steps.length)return
    function move(delta:number){
      const next=steps.slice()
      const [step]=next.splice(index,1)
      index+=delta
      next.splice(index,0,step)
      save(next)
    }
    const left=button('←',()=>move(-1),index===0)
    const right=button('→',()=>move(1),index===steps.length-1)
    left.title='Переместить раньше'
    right.title='Переместить позже'
    button('Удалить шаг',()=>save(steps.filter((_,i)=>i!==index)))
    function field(key:keyof PlayStep,title:string,options:Record<string,string>){
      const label=document.createElement('label'),select=document.createElement('select')
      label.append(title,select)
      select.name=key
      for(const [id,name] of Object.entries(options))select.add(new Option(name,id))
      select.value=String(steps[index][key]??'hero')
      select.onchange=()=>save(steps.map((s,i)=>i===index?{...s,[key]:key==='ms'?Number(select.value):select.value}:s))
      root.append(label)
    }
    field('motion','Анимация',motions)
    field('from','Откуда',anchors)
    field('to','Куда',anchors)
    field('tint','Свечение',tints)
    field('sound','Звук',sounds)
    field('ms','Длина',Object.fromEntries(durations.map(ms=>[ms,ms+' мс'])))
  }
}
