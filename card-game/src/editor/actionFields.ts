import {actionHints,library,choosePrimary,actionName,profileLayer,previewTargets} from './actionLibrary.ts'
import {strikeControls} from './strikeFields.ts'
import {magicFields} from './magicFields.ts'
import {iceSliders} from './iceFields.ts'
import {clearIce} from '../domain/iceFx.ts'
import {soundFields} from './soundFields.ts'
import {actionProfile} from '../workshop/appearance.ts'
import {controlsFor} from '../domain/traitFx.ts'
import {choices as workshop} from '../creatures/settings.ts'
import {families,family,preset,variants,visuals,type LayerFx,type ActionFx,type Decorated} from '../domain/actionFx.ts'
import {actionKey,readActions} from '../workshop/fxDefaults.ts'
import {previewAction} from './actionPreview.ts'
import type {CardArt} from '../workshop/cardArt.ts'
let art:CardArt
export function setActionArt(value:CardArt){art=value}

export function actionFields(parent:HTMLElement,step:Decorated,key:string,save:()=>void){
  const group=family(key,step)
  if(!group)return
  const box=document.createElement('details'),title=document.createElement('summary'),root=document.createElement('div')
  box.className='actionFx'
  box.append(title,root)
  parent.append(box)
  let shared=false,stop=()=>{}
  const projectile=group==='damage'||group==='freeze'||group==='silence'
  const panels=new Map<boolean,HTMLDetailsElement>()
  let body=root
  const render=()=>{
    stop()
    const focus=root.contains(document.activeElement)?document.activeElement?.getAttribute('aria-label'):null
    const defaults=readActions(),base=defaults[group],own=shared?base:step.fx
    const fx=own??base
    title.textContent='Анимация · '+actionName(fx)+(shared?' · по умолчанию':!own?' · общая':'')
    body.replaceChildren()
    function row(name:string,field:HTMLElement){
      const label=document.createElement('label')
      field.setAttribute('aria-label',name)
      label.append(body===root?name:name.replace(/ второго эффекта$/,''),field);body.append(label)
    }
    function slider(name:string,n:number,min:number,max:number,set:(value:number)=>void,suffix=' мс',step=suffix===' мс'?10:1){
      const field=document.createElement('input'),value=document.createElement('output')
      field.type='range';field.min=String(min);field.max=String(max);field.step=String(step);field.value=String(n)
      const show=()=>value.textContent=field.value+suffix
      show();field.oninput=show
      field.onchange=()=>set(field.valueAsNumber)
      row(name,field);field.after(value)
    }
    function select(name:string,options:Record<string,string>,value:string,change:(v:string)=>void,empty=''){
      const input=document.createElement('select')
      if(options===visuals){
        input.add(new Option(empty,''))
        for(const [label,ids] of Object.entries(library)){
          const section=document.createElement('optgroup')
          section.label=label
          for(const id of ids)section.append(new Option(visuals[id],id))
          input.append(section)
        }
      }else for(const [id,label] of Object.entries(options))input.add(new Option(label,id))
      input.value=value
      input.onchange=()=>change(input.value)
      row(name,input)
    }
    function change(value?:ActionFx){
      if(value)value=art.style.resolveStrike(value)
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
    note.textContent=shared?'Сразу сохраняется в этом браузере для действий без своей настройки.':'Эффекты не добавляют урон и не меняют выбор целей.'
    body.append(note)
    select('Анимация действия',visuals,own?.visual??'',
      v=>change(v?choosePrimary(fx,v as ActionFx['visual']):undefined),shared?'Стандарт игры':'Общая · '+actionName(base))
    const restoreFocus=()=>{if(focus)root.querySelector<HTMLElement>(`[aria-label="${focus}"]`)?.focus({preventScroll:true})}
    if(!fx)return restoreFocus()
    function layerFields(layer:LayerFx,second:boolean,update:(value:LayerFx)=>void){
      const panel=document.createElement('details'),summary=document.createElement('summary')
      panel.className='fxLayer'
      panel.open=panels.get(second)?.open??false
      panels.set(second,panel)
      const clean=profileLayer(layer)
      const edited=Object.keys(layer).length!==Object.keys(clean).length
      summary.textContent=(second?'2 · ':'1 · ')+visuals[layer.visual]+' · '+layer.ms+' мс'+(edited?' · свои настройки':'')
      body=document.createElement('div')
      panel.append(summary,body)
      root.append(panel)
      if(edited){
        const reset=document.createElement('button')
        reset.type='button'
        reset.textContent='Вернуть профиль слоя '+(second?'2':'1')
        reset.onclick=()=>update(clean)
        body.append(reset)
      }
      const choices=variants[layer.visual]
      if(Object.keys(choices).length){
        const label=layer.visual!=='freeze'&&(layer.visual==='destroy'||!!controlsFor(layer.visual))?'По профилю мастерской':'Стандарт · '+Object.values(choices)[0]
        select(second?'Вариант второго эффекта':'Вариант эффекта',{'':label,...choices},layer.variant??'',variant=>{
          const next={...layer}
          if(layer.visual==='strike')delete next.strike
          if(layer.visual==='fire'||layer.visual==='lightning'){
            delete next.magicIntensity
            delete next.boltVoice
            delete next.stormProfile
          }
          if(layer.visual==='freeze'||layer.visual==='ice')clearIce(next)
          if(layer.visual==='freeze'&&variant&&variant!=='shell'){
            delete next.freezePower
            delete next.freezeSpeed
          }
          if(variant)next.variant=variant
          else delete next.variant
          update(next)
        })
      }
      iceSliders(body,art,layer,second,slider,update)
      const visual=layer.visual
      const controls=controlsFor(visual,layer.variant)
      if(controls){
        const {fields,options}=controls
        const unit=actionProfile(art.style,visual,false,innerWidth<innerHeight)
        const pulse=visual==='bleed'
        if(visual==='shield'){
          select('Исчезновение сферы'+(second?' второго эффекта':''),{fade:'Плавное',break:'Разрушение'},layer.shatter?'break':'fade',v=>{
            const next={...layer}
            if(v==='break')next.shatter=true
            else delete next.shatter
            update(next)
          })
        }
        if(pulse){
          select('Пульсация'+(second?' второго эффекта':''),{'':'По профилю мастерской',on:'Вкл.',off:'Выкл.'},
            layer.dropPulse===undefined?'':layer.dropPulse?'on':'off',v=>{
              const next={...layer}
              if(v)next.dropPulse=v==='on'
              else delete next.dropPulse
              update(next)
            })
        }
        for(const key of options){
          const name={placementColor:'Цвет размещения',divineMotion:'Движение сферы',dropMotion:'Движение капли',rattleColor:visual==='rattle'?'Цвет импульса':'Цвет знака',rattleStyle:'Оправа знака',
            lifestealColor:visual==='lifesteal'?'Цвет потока':'Цвет знака',rebirthColor:'Цвет знака',
            lifestealStyle:'Оправа знака',rebirthStyle:'Оправа знака',finish:'Фактура',windColor:'Цвет следа',windDirection:'Вращение',auraColor:'Цвет ауры',poisonColor:'Цвет яда',poisonStyle:'Оправа знака'}[key]
          select(name+(second?' второго эффекта':''),{'':'По профилю мастерской',...workshop[key]},layer[key]??'',v=>{
            const next={...layer}
            if(v)Object.assign(next,{[key]:v})
            else delete next[key]
            update(next)
          })
        }
        for(const [key,label,min,max] of fields){
          slider((key==='bleedRounds'?'Число на капле':label)+(second?' второго эффекта':''),layer[key]??unit[key],min,max,
            value=>update({...layer,[key]:value}),key==='bleedRounds'?'':key==='dropX'||key.endsWith('Y')?' ед.':'%')
        }
      }
      const color=document.createElement('input')
      color.type='color';color.value=layer.color
      color.onchange=()=>update({...layer,color:color.value})
      row(second?'Цвет второго эффекта':'Цвет',color)
      strikeControls(body,art,layer,second,update,select,slider)
      if(layer.visual!=='strike')slider(second?'Длительность второго эффекта':'Длительность',layer.ms,250,1800,ms=>update({...layer,ms}))
      soundFields(layer,second,update,body,art.style.unit.armorVolume,select,slider)
      magicFields(body,art,layer,second,update,select,slider)
      body=root
    }
    const targets=previewTargets(key,step,shared&&projectile&&group!=='silence')
    if(targets.spread){
      select('По целям',{all:'Одновременно',wave:'Волна',chain:'Цепь'},fx.spread?.mode??'all',mode=>{
        const next={...fx}
        if(mode==='wave'||mode==='chain')next.spread={mode,ms:mode==='chain'?300:120}
        else delete next.spread
        change(next)
      })
      const spread=fx.spread
      if(spread){
        const chain=spread.mode==='chain'
        slider(chain?'Перелёт между целями':'Интервал запуска',spread.ms,chain?250:50,chain?800:500,
          ms=>change({...fx,spread:{...spread,ms}}))
        body.append(chain?'После попадания следующая цель получает снаряд от предыдущей.':'Снаряды вылетают из источника по очереди.')
      }
    }
    select('Второй эффект',visuals,fx.extra?.effect.visual??'',v=>{
      const next={...fx}
      if(v)next.extra={at:fx.extra?.at??'impact',effect:{...preset(v as ActionFx['visual']),sound:'off'}}
      else delete next.extra
      change(next)
    },'Нет')
    const extra=fx.extra
    if(extra){
      select('Начало второго эффекта',{start:'Одновременно с первым',impact:projectile?'При попадании':'После основного движения'},extra.at,
        at=>change({...fx,extra:{...extra,at:at as 'start'|'impact'}}))
    }
    const resolved=art.style.resolveStrike(fx)
    layerFields(resolved,false,change)
    if(extra&&resolved.extra)layerFields(resolved.extra.effect,true,effect=>change({...fx,extra:{...extra,effect}}))
    stop=previewAction(body,art,resolved,targets,group,projectile)
    restoreFocus()
    actionHints(body,fx,group)
  }
  function caption(){
    const current=step.fx??readActions()[group!]
    title.textContent='Анимация · '+actionName(current)+(step.fx?'':' · общая')
  }
  box.ontoggle=()=>{
    if(box.open)render()
    else{stop();shared=false;caption()}
  }
  caption()
}
