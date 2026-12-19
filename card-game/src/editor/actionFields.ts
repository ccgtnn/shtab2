import {families,family,preset,visuals,tones,type ActionFx,type Decorated} from '../domain/actionFx.ts'
import {actionKey,readActions} from '../workshop/fxDefaults.ts'
import {drawAction} from '../scene/actionFx.ts'
import {abilityTone,unlockImpact} from '../audio.ts'

export function actionFields(parent:HTMLElement,step:Decorated,key:string,save:()=>void){
  const group=family(key,step)
  if(!group)return
  const box=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('div')
  box.className='actionFx'
  box.append(title,body)
  parent.append(box)
  let shared=false,frame=0
  const render=()=>{
    cancelAnimationFrame(frame)
    const defaults=readActions(),base=defaults[group],own=shared?base:step.fx
    const fx=own??base
    title.textContent='Анимация · '+(fx?visuals[fx.visual]:'Стандарт')+(!shared&&!own?' · общая':'')
    body.replaceChildren()
    function row(name:string,field:HTMLElement){
      const label=document.createElement('label')
      field.setAttribute('aria-label',name)
      label.append(name,field);body.append(label)
    }
    function select(name:string,options:Record<string,string>,value:string,change:(v:string)=>void){
      const input=document.createElement('select')
      for(const [id,label] of Object.entries(options))input.add(new Option(label,id))
      input.value=value
      input.onchange=()=>change(input.value)
      row(name,input)
    }
    function change(value?:ActionFx){
      if(shared){
        try{
          if(value)defaults[group!]=value
          else delete defaults[group!]
          localStorage.setItem(actionKey,JSON.stringify(defaults))
        }catch{body.append('Не удалось сохранить настройки браузера.');return}
      }else{
        if(value)step.fx=value
        else delete step.fx
        save()
      }
      render()
    }
    select('Настройки анимации',{step:'Это действие',all:'По умолчанию · '+families[group!]},shared?'all':'step',v=>{shared=v==='all';render()})
    const note=document.createElement('p')
    note.textContent=shared?'Сразу сохраняется в этом браузере для действий без своей настройки.':'Влияет только на изображение и звук. Правила действия сохраняются.'
    body.append(note)
    select('Анимация действия',{'':shared?'Стандарт игры':'Общая · '+(base?visuals[base.visual]:'Стандарт'),...visuals},own?.visual??'',
      v=>change(v?preset(v as ActionFx['visual']):undefined))
    if(!fx)return
    const color=document.createElement('input')
    color.type='color';color.value=fx.color
    color.onchange=()=>change({...fx,color:color.value})
    row('Цвет',color)
    const slider=document.createElement('input'),value=document.createElement('output')
    slider.type='range';slider.min='250';slider.max='1800';slider.step='10';slider.value=String(fx.ms)
    const show=()=>value.textContent=slider.value+' мс'
    show();slider.oninput=show
    slider.onchange=()=>change({...fx,ms:slider.valueAsNumber})
    row('Длительность',slider);slider.after(value)
    select('Звук действия',tones,fx.sound,s=>change({...fx,sound:s as ActionFx['sound']}))
    const canvas=document.createElement('canvas'),button=document.createElement('button')
    canvas.width=620;canvas.height=220
    button.type='button';button.textContent='▶ Показать эффект'
    body.append(canvas,button)
    const c=canvas.getContext('2d')!,a={x:95,y:135,r:49},b={x:511,y:102,r:55}
    function paint(ms:number){
      c.clearRect(0,0,620,220)
      for(const p of [a,b]){
        c.fillStyle='#182c40';c.strokeStyle='#9d8458';c.lineWidth=3
        c.beginPath();c.arc(p.x,p.y,p.r,0,7);c.fill();c.stroke()
        c.fillStyle='#ebdbbc';c.font='18px system-ui';c.textAlign='center'
        c.fillText(p===a?'Источник':'Цель',p.x,p.y+6)
      }
      drawAction(c,fx!,a,group==='rattle'?a:b,ms)
    }
    paint(fx.ms*.53)
    button.onclick=()=>{
      cancelAnimationFrame(frame)
      unlockImpact()
      const start=performance.now()
      let sounded=false
      function tick(now:number){
        if(!canvas.isConnected||!canvas.getClientRects().length)return
        const ms=Math.max(0,now-start)
        if(!sounded&&ms>=(group==='damage'||group==='freeze'?fx!.ms:0)){abilityTone(fx!.sound);sounded=true}
        paint(ms)
        if(ms<fx!.ms+400)frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
    }
  }
  box.ontoggle=()=>{if(box.open)render();else cancelAnimationFrame(frame)}
  const current=step.fx??readActions()[group]
  title.textContent='Анимация · '+(current?visuals[current.visual]:'Стандарт')+(step.fx?'':' · общая')
}
