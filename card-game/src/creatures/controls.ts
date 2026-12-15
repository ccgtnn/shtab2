import {ranges} from '../ranges.ts'
import {choices,groups,type Settings} from './settings.ts'

export function controls(current:()=>Settings,change:(k:keyof Settings)=>void,mixed:(k:keyof Settings)=>boolean){
  const updates:(()=>void)[]=[]
  const rarity=document.querySelector<HTMLSelectElement>('#rarity')!
  const different=()=>Object.assign(new Option('Разные',''),{disabled:true})
  rarity.add(different())
  rarity.onchange=()=>{
    current().legend=rarity.selectedIndex===1
    change('legend')
  }
  updates.push(()=>rarity.selectedIndex=mixed('legend')?2:Number(current().legend))
  const labels={legendStyle:'Оформление',face:'Портрет',side:'Сторона',frame:'Рамка',shape:'Форма',style:'Медальоны',state:'Состояние'}
  for(const k of Object.keys(choices) as (keyof typeof choices)[]){
    const label=document.createElement('label')
    const select=document.createElement('select')
    for(const [id,title] of Object.entries(choices[k]))select.add(new Option(title,id))
    if(k==='legendStyle')select.add(different())
    label.append(labels[k],select)
    document.querySelector('#choices')!.append(label)
    select.onchange=()=>{
      Object.assign(current(),{[k]:select.value})
      change(k)
    }
    updates.push(()=>{
      select.value=k==='legendStyle'&&mixed(k)?'':current()[k]
      label.hidden=k==='side'&&!document.querySelector<HTMLElement>('#field')!.hidden
    })
  }
  for(const [title,fields] of Object.entries(groups)){
    const group=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent=title
    group.append(summary)
    document.querySelector('#sliders')!.append(group)
    if(fields[0][0]==='goldWidth'){
      const label=document.createElement('label')
      const toggle=document.createElement('input')
      toggle.type='checkbox'
      label.append('Анимация золота',toggle)
      group.append(label)
      toggle.onchange=()=>{
        current().legendAnimate=toggle.checked
        change('legendAnimate')
      }
      updates.push(()=>toggle.checked=current().legendAnimate)
    }
    for(const [key,name,min,max] of fields){
      if(max===999){
        const label=document.createElement('label')
        const input=document.createElement('input')
        Object.assign(input,{type:'number',min,max,inputMode:'numeric'})
        label.append(name,input)
        group.append(label)
        input.oninput=()=>{
          if(!input.validity.valid||!input.value)return
          current()[key]=input.valueAsNumber
          change(key)
        }
        input.onchange=()=>input.value=String(current()[key])
        updates.push(()=>input.value=String(current()[key]))
      }else{
        const unit=max>=50?'%':''
        updates.push(...ranges(group,[[key,name,min,max,1,unit]],current,k=>k!=='ratio'||current().shape!=='circle'))
        group.lastElementChild!.addEventListener('input',()=>change(key))
      }
    }
  }
  return ()=>updates.forEach(update=>update())
}
