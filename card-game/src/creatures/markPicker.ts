import {marks,paintMark} from '../scene/creature/marks.ts'
import {hues,motifs,pigments,type Pigment} from '../scene/creature/markArt.ts'
import type {Settings} from './settings.ts'

type Key=keyof Settings
type Form={current:()=>Settings,mixed:(k:Key)=>boolean,change:(k:Key)=>void}
export function markPicker(box:HTMLElement,key:Key,form:Form){
  const mark=marks.find(k=>key===k+'Icon'||key===k+'Color')
  if(!mark&&key!=='windColor'&&key!=='auraColor'&&key!=='placementColor')return
  const color=key.endsWith('Color')
  const colorKey=key as 'windColor'|'auraColor'|`${typeof marks[number]}Color`
  const group=document.createElement('div')
  group.className=color?'palette':'motifs'
  group.setAttribute('role','group')
  group.setAttribute('aria-label',color?'Цвет':'Иконка')
  box.append(group)
  const caption=document.createElement('div')
  if(color)group.append(caption)
  const updates=Object.entries(!mark||color?hues:motifs[mark]).map(([id,name])=>{
    const button=document.createElement('button')
    button.title=name
    button.setAttribute('aria-label',name)
    button.dataset.value=id
    button.onclick=()=>{
      Object.assign(form.current(),{[key]:id})
      form.change(key)
    }
    group.append(button)
    const canvas=document.createElement('canvas')
    if(color){
      const [light,mid,dark]=pigments[id as Pigment]
      button.style.background='radial-gradient(circle at 40% 24%,'+light+','+mid+' 55%,'+dark+')'
    }else{
      canvas.width=canvas.height=96
      button.append(canvas,name)
    }
    return (s:Settings)=>{
      button.setAttribute('aria-pressed',String(!form.mixed(key)&&s[key]===id))
      if(!color&&mark){
        const c=canvas.getContext('2d')!
        c.setTransform(1,0,0,1,0,0)
        c.clearRect(0,0,96,96)
        c.setTransform(1.55,0,0,1.55,48,48)
        paintMark(c,{...s,[key]:id},mark)
      }
    }
  })
  return ()=>{
    const s=form.current()
    if(color)caption.textContent='Цвет · '+(form.mixed(key)?'Разные':hues[s[colorKey]])
    updates.forEach(update=>update(s))
  }
}
