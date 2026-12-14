import { presets, type Impact } from './animation/presets'

const fields = [
  ['windup','Замах',40,240,5,' мс'],
  ['dash','Рывок',60,260,5,' мс'],
  ['stop','Пауза контакта',0,120,5,' мс'],
  ['recoil','Отдача',0,.8,.01,''],
  ['shake','Встряска',0,8,.1,' px'],
  ['sparks','Искры',0,32,1,''],
] as const

export function tuning(){
  const weight=document.querySelector<HTMLSelectElement>('#weight')!
  const panel=document.querySelector<HTMLDetailsElement>('#tuning')!
  const sliders=document.querySelector<HTMLElement>('#sliders')!
  const settings=structuredClone(presets)
  const key=()=>weight.value as keyof typeof presets
  const current=()=>settings[key()]
  const refresh=fields.map(([name,title,min,max,step,unit])=>{
    const label=document.createElement('label')
    const input=document.createElement('input')
    const value=document.createElement('span')
    Object.assign(input,{type:'range',min,max,step})
    input.setAttribute('aria-label',title)
    label.append(title,input,value)
    sliders.append(label)
    function update(){
      input.value=String(current()[name])
      value.textContent=input.value.replace('.',',')+unit
    }
    input.oninput=()=>{
      current()[name]=input.valueAsNumber
      update()
    }
    return update
  })
  const sync=()=>refresh.forEach(update=>update())
  weight.onchange=sync
  document.querySelector<HTMLButtonElement>('#defaults')!.onclick=()=>{
    settings[key()]={...presets[key()]}
    sync()
  }
  document.addEventListener('pointerdown',e=>{
    if(!panel.contains(e.target as Node)&&e.target!==weight)panel.open=false
  })
  panel.onkeydown=e=>{if(e.key==='Escape')panel.open=false}
  sync()
  return ():Impact=>current()
}
