import { palettes, type Palette } from './animation/energy'
import { deathDefaults,type Choice } from './animation/death'
import type { Mode } from './animation/route'
import { createSettings } from './settings'
import type { ArrowLayer, ArrowStyle } from './scene/aim'
import { maxParticles, type presets, type Impact } from './animation/presets'

const fields = [
  ['windup','Замах',40,240,5,' мс'],
  ['dash','Рывок',60,260,5,' мс'],
  ['stop','Пауза контакта',0,120,5,' мс'],
  ['recoil','Отдача',0,.8,.01,''],
  ['shake','Встряска',0,8,.1,' px'],
  ['sparks','Частицы удара',0,maxParticles,1,''],
] as const

export function tuning(){
  const weight=document.querySelector<HTMLSelectElement>('#weight')!
  const panel=document.querySelector<HTMLDetailsElement>('#tuning')!
  const sliders=document.querySelector<HTMLElement>('#sliders')!
  const {settings,style,routes,resetImpact,resetAim}=createSettings()
  const tabs=Array.from(panel.querySelectorAll<HTMLButtonElement>('[role=tab]'))
  function activate(selected:HTMLButtonElement){
    for(const tab of tabs){
      const active=tab===selected
      tab.tabIndex=active?0:-1
      tab.setAttribute('aria-selected',String(active))
      document.getElementById(tab.getAttribute('aria-controls')!)!.hidden=!active
    }
    panel.querySelector('section')!.scrollTop=0
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>activate(tab)
    tab.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault()
        const other=tabs[(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length]
        activate(other)
        other.focus()
      }
    }
  })
  const death={...deathDefaults}
  const kind=document.querySelector<HTMLSelectElement>('#death-kind')!
  kind.oninput=()=>{death.kind=kind.value as Choice}
  const syncDeath=ranges(document.querySelector<HTMLElement>('#death-sliders')!,[
    ['duration','Гибель',200,1000,10,' мс'],
    ['density','Частицы',0,150,5,'%'],
    ['reflow','Перестроение',100,600,10,' мс'],
    ['inertia','Инерция',0,100,5,'%'],
  ],()=>death)
  function resetDeath(){
    Object.assign(death,deathDefaults)
    kind.value=death.kind
    syncDeath.forEach(update=>update())
  }
  document.querySelector<HTMLButtonElement>('#death-reset')!.onclick=resetDeath
  resetDeath()
  const key=()=>weight.value as keyof typeof presets
  const current=()=>settings[key()]
  const route=document.querySelector<HTMLSelectElement>('#route')!
  const profile=()=>routes[key()]
  const refresh=ranges(sliders,fields,current)
  const movement=ranges(document.querySelector<HTMLElement>('#route-sliders')!,[
    ['bend','Выраженность дуги',0,150,5,'%'],
    ['lean','Наклон существа',0,150,5,'%'],
    ['trail','Интенсивность следа',0,150,5,'%'],
  ],profile,name=>name!=='bend'||profile().mode==='arc')
  route.oninput=()=>{
    profile().mode=route.value as Mode
    movement.forEach(update=>update())
  }
  const layer=document.querySelector<HTMLSelectElement>('#arrow-layer')!
  layer.oninput=()=>{style.layer=layer.value as ArrowLayer}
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
    ['contour','Интенсивность контура',0,150,5,'%'],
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
    layer.value=style.layer
    type.value=style.style
    syncAim.forEach(update=>update())
  }
  type.oninput=()=>{
    style.style=type.value as ArrowStyle
    updateAim()
  }
  document.querySelector<HTMLButtonElement>('#aim-reset')!.onclick=()=>{
    resetAim()
    updateAim()
  }
  updateAim()
  const sync=()=>{
    route.value=profile().mode
    movement.forEach(update=>update())
    refresh.forEach(update=>update())
  }
  weight.onchange=sync
  document.querySelector<HTMLButtonElement>('#defaults')!.onclick=()=>{
    resetImpact(key())
    sync()
  }
  document.addEventListener('pointerdown',e=>{
    if(!panel.contains(e.target as Node)&&e.target!==weight)panel.open=false
  })
  panel.onkeydown=e=>{if(e.key==='Escape')panel.open=false}
  sync()
  const routeOptions=()=>({...profile(),color:palettes[style.palette].inner})
  return {params:():Impact=>current(),style,death,routeOptions}
}

export function ranges<K extends string>(sliders:HTMLElement,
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
