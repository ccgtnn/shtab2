import {stateNames,powerKey,type Appearance,type State} from '../scene/states/model.ts'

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
    intensity.append(slider,value)
    row.append(label,button,intensity)
    all.before(row)
    return ()=>{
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
