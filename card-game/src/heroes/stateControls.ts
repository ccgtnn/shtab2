import {ranges} from '../ranges.ts'
import {dropFields} from './settings.ts'
import {stateNames,powerKey,type Appearance,type State,type Style} from '../scene/states/model.ts'

const labels={
  bleed:['Кровотечение','Срабатывание'],
  freeze:['Заморозка','Раскол'],
  divine:['Божественный щит','Разрушение'],
  barrier:['Неуязвимость','Снятие'],
}

export function stateControls(current:()=>Appearance,toggle:(name:State)=>void,replay:(names:State[])=>void){
  const all=document.querySelector<HTMLButtonElement>('#replay')!
  const controls=stateNames.map(name=>{
    const key=powerKey(name)
    const [title,action]=labels[name]
    const row=document.createElement('div')
    const box=document.createElement('input')
    const label=document.createElement('label')
    box.type='checkbox'
    box.oninput=()=>{current()[name]=box.checked;toggle(name)}
    label.append(box,title)
    const button=document.createElement('button')
    button.textContent=action
    button.onclick=()=>replay([name])
    const intensity=document.createElement('label')
    const slider=document.createElement('input')
    const value=document.createElement('span')
    slider.type='range'
    slider.setAttribute('aria-label',title+' · интенсивность')
    slider.oninput=()=>{current()[key]=slider.valueAsNumber}
    intensity.className='power'
    intensity.append(slider,value)
    row.append(label,button,intensity)
    const extra:(()=>void)[]=[]
    if(name==='bleed'||name==='divine'){
      const field=name==='bleed'?'bleedStyle':'divineStyle'
      const names=name==='bleed'?['Алая','Рубин','Багровая']:['Классика','Стекло','Магия']
      const style=document.createElement('label')
      const select=document.createElement('select')
      for(const [i,code] of ['A','B','C'].entries())select.add(new Option(code+' · '+names[i],code))
      select.oninput=()=>{current()[field]=select.value as Style}
      style.append(name==='bleed'?'Капля':'Сфера щита',select)
      row.append(style)
      extra.push(()=>{select.value=current()[field]})
    }
    if(name==='bleed'){
      const group=document.createElement('fieldset')
      group.className='drop'
      extra.push(...ranges(group,dropFields,current))
      const pulse=document.createElement('input')
      const togglePulse=document.createElement('label')
      pulse.type='checkbox'
      pulse.oninput=()=>{current().dropPulse=pulse.checked}
      togglePulse.append(pulse,'Пульсация капли')
      extra.push(()=>{pulse.checked=current().dropPulse})
      row.append(group,togglePulse)
    }
    all.before(row)
    return ()=>{
      extra.forEach(sync=>sync())
      box.checked=current()[name]
      slider.value=String(current()[key])
      value.textContent=slider.value+'%'
    }
  })
  all.onclick=()=>{
    const enabled=stateNames.filter(name=>current()[name])
    replay(enabled.length?enabled:[...stateNames])
  }
  return ()=>controls.forEach(sync=>sync())
}
