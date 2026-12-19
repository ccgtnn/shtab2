import {families,family,preset,variants,visuals,tones,type ActionFx,type Decorated} from '../domain/actionFx.ts'
import {actionKey,readActions} from '../workshop/fxDefaults.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {surface} from '../scene/creature/render.ts'
import {deathSource,drawAction} from '../scene/actionFx.ts'
import {prepareSound,actionSound} from '../actionSound.ts'

import type {CardArt} from '../workshop/cardArt.ts'
let art:CardArt
export function setActionArt(value:CardArt){art=value}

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
    const choices=variants[fx.visual]
    if(Object.keys(choices).length){
      const label=['rattle','shield','destroy'].includes(fx.visual)?'По профилю мастерской':'Стандарт · '+Object.values(choices)[0]
      select('Вариант эффекта',{'':label,...choices},fx.variant??'',variant=>{
        const next={...fx}
        if(variant)next.variant=variant
        else delete next.variant
        change(next)
      })
    }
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
    const c=canvas.getContext('2d')!,a={x:101,y:143,r:68},b={x:507,y:109,r:77}
    const target=group==='rattle'?a:b
    const backdrop=c.createRadialGradient(310,110,0,310,110,345)
    backdrop.addColorStop(0,'#17243c');backdrop.addColorStop(1,'#070e1d')
    const unit=art.style.unit,cache=layerCache()
    const actors=[a,b].map(p=>{
      const face=p===a?'06':'12'
      const look={...unit,face,state:'normal',side:p===a?'ally':'enemy',hp:5,baseHP:5,attack:3,armor:0,
        rattle:p===target&&fx!.visual==='rattle',taunt:'none',rebirth:false,poison:false,legend:false} as const
      return {p,layer:surface(cache,art.pictures.get(face)!,look,.85)}
    })
    const victim=fx.visual==='destroy'?deathSource(actors.find(x=>x.p===target)!.layer.base,(fx.variant??unit.deathStyle)==='B'):undefined
    function paint(ms:number){
      c.fillStyle=backdrop;c.fillRect(0,0,620,220)
      for(const {p,layer} of actors){
        if(victim&&p===target)continue
        c.save();c.translate(p.x,p.y);c.scale(p.r/173,p.r/173)
        layer(c,ms/1000)
        c.restore()
      }
      drawAction(c,fx!,a,target,ms,art,victim)
    }
    const sample=fx.visual==='lightning'?fx.ms+85:fx.visual==='fire'||fx.visual==='ice'?fx.ms*.78:(fx.ms+400)*.42
    paint(sample)
    let generation=0
    button.onclick=async()=>{
      cancelAnimationFrame(frame)
      const token=++generation
      await prepareSound(fx!)
      if(token!==generation||!canvas.isConnected||!box.open)return
      if(group==='damage'||group==='freeze')actionSound(fx!,art.style.unit,true)
      const start=performance.now()
      let sounded=false
      function tick(now:number){
        if(!canvas.isConnected||!canvas.getClientRects().length)return
        const ms=Math.max(0,now-start)
        if(!sounded&&ms>=(group==='damage'||group==='freeze'?fx!.ms:0)){actionSound(fx!,art.style.unit);sounded=true}
        paint(ms)
        if(ms<fx!.ms+400)frame=requestAnimationFrame(tick)
        else paint(sample)
      }
      frame=requestAnimationFrame(tick)
    }
  }
  box.ontoggle=()=>{if(box.open)render();else cancelAnimationFrame(frame)}
  const current=step.fx??readActions()[group]
  title.textContent='Анимация · '+(current?visuals[current.visual]:'Стандарт')+(step.fx?'':' · общая')
}
