import { palettes, type Palette } from './animation/energy'
import { defaults, type ArrowStyle } from './scene/aim'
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
  const refresh=ranges(sliders,fields,current)
  const style={...defaults}
  const type=document.querySelector<HTMLSelectElement>('#arrow-style')!
  const energy=document.querySelector<HTMLElement>('#energy-settings')!
  const palette=document.querySelector<HTMLFieldSetElement>('#palette')!
  const particles=document.querySelector<HTMLInputElement>('#particles')!
  const colorName=document.querySelector<HTMLElement>('#palette-name')!
  const swatches=(Object.keys(palettes) as Palette[]).map(key=>{
    const color=palettes[key]
    const input=document.createElement('input')
    Object.assign(input,{type:'radio',name:'palette',value:key,title:color.name})
    input.setAttribute('aria-label',color.name)
    input.style.setProperty('--color','#'+color.tip.toString(16).padStart(6,'0'))
    input.oninput=()=>{
      style.palette=key
      colorName.textContent=color.name
    }
    palette.append(input)
    return input
  })
  particles.oninput=()=>{style.particles=particles.checked}
  const dynamic=document.querySelector<HTMLInputElement>('#dynamic')!
  dynamic.oninput=()=>{
    style.dynamic=dynamic.checked
    updateAim()
  }
  const syncAim=ranges(document.querySelector<HTMLElement>('#aim-sliders')!,[
    ['contour','Контур',0,150,5,'%'],
    ['intensity','Насыщенность',0,150,5,'%'],
    ['curve','Макс. изгиб',0,.6,.02,''],
    ['elasticity','Упругость',0,150,10,' мс'],
    ['width','Толщина',3,12,1,' px'],
    ['head','Наконечник',14,38,1,' px'],
    ['glow','Свечение',0,2,.1,''],
    ['speed','Скорость',.25,2.5,.25,'×'],
  ],()=>style,name=>name==='intensity'?style.style==='energy':
    name==='elasticity'||name==='curve'?style.style!=='classic':
    name!=='speed'||style.style==='energy'||style.style==='segments')
  function updateAim(){
    energy.hidden=style.style!=='energy'
    colorName.textContent=palettes[style.palette].name
    for(const input of swatches)input.checked=input.value===style.palette
    particles.checked=style.particles
    dynamic.checked=style.dynamic
    dynamic.parentElement!.hidden=style.style==='classic'
    type.value=style.style
    syncAim.forEach(update=>update())
  }
  type.oninput=()=>{
    style.style=type.value as ArrowStyle
    updateAim()
  }
  document.querySelector<HTMLButtonElement>('#aim-reset')!.onclick=()=>{
    Object.assign(style,defaults)
    updateAim()
  }
  updateAim()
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
  return {params:():Impact=>current(),style}
}

function ranges<K extends string>(sliders:HTMLElement,
  fields:readonly (readonly [K,string,number,number,number,string])[],
  current:()=>Record<K,number>,show:(name:K)=>boolean=()=>true){
  return fields.map(([name,title,min,max,step,unit])=>{
    const label=document.createElement('label')
    const input=document.createElement('input')
    const value=document.createElement('span')
    Object.assign(input,{type:'range',min,max,step})
    input.setAttribute('aria-label',title)
    label.append(title,input,value)
    sliders.append(label)
    function update(){
      label.hidden=!show(name)
      input.value=String(current()[name])
      value.textContent=input.value.replace('.',',')+unit
    }
    input.oninput=()=>{
      current()[name]=input.valueAsNumber
      update()
    }
    return update
  })
}
