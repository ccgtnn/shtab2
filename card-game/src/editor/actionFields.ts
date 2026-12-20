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
  const box=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('div')
  box.className='actionFx'
  box.append(title,body)
  parent.append(box)
  let shared=false,stop=()=>{}
  const projectile=group==='damage'||group==='freeze'||group==='silence'
  const groupBurn=key==='burn'&&('target' in step||'scope' in step&&(step.scope==='neighbors'||step.scope==='enemies'))
  const multi=['splash','area','freezeGroup','armorVolley'].includes(key)||
    key==='damage'&&('target' in step&&['enemyUnits','allOthers'].includes(String(step.target))||
      'scope' in step&&(step.scope==='neighbors'||step.scope==='enemies'))
  const render=()=>{
    stop()
    const defaults=readActions(),base=defaults[group],own=shared?base:step.fx
    const fx=own??base
    title.textContent='Анимация · '+(fx?visuals[fx.visual]:'Стандарт')+(!shared&&!own?' · общая':'')
    body.replaceChildren()
    function row(name:string,field:HTMLElement){
      const label=document.createElement('label')
      field.setAttribute('aria-label',name)
      label.append(name,field);body.append(label)
    }
    function slider(name:string,n:number,min:number,max:number,set:(value:number)=>void,suffix=' мс',step=suffix===' мс'?10:1){
      const field=document.createElement('input'),value=document.createElement('output')
      field.type='range';field.min=String(min);field.max=String(max);field.step=String(step);field.value=String(n)
      const show=()=>value.textContent=field.value+suffix
      show();field.oninput=show
      field.onchange=()=>set(field.valueAsNumber)
      row(name,field);field.after(value)
    }
    function select(name:string,options:Record<string,string>,value:string,change:(v:string)=>void){
      const input=document.createElement('select')
      for(const [id,label] of Object.entries(options))input.add(new Option(label,id))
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
    if(fx?.visual==='bleed'||fx?.extra?.effect.visual==='bleed')
      body.append('Число на капле служит подписью. Оно не задаёт длительность эффекта и не наносит урон.')
    if(fx?.visual==='rattleMark'||fx?.extra?.effect.visual==='rattleMark')
      body.append('Для срабатывания добавь «Предсмертный хрип» отдельным слоем. Знак не меняет способности карты.')
    if(group==='secret')body.append('Оба слоя и звук запускаются при раскрытии секрета. Розыгрыш остаётся скрытым.')
    if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='taunt'||layer?.visual==='windfury'))
      body.append('Щит и вихрь временные. Они не меняют выбор цели и число атак.')
    if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='poison'||layer?.visual==='poisonMark'||layer?.visual==='aura'))
      body.append('Временный эффект не даёт ауру и не отравляет цель. Знак яда и срабатывание можно сочетать в двух слоях.')
    if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='lifesteal'||layer?.visual==='lifestealMark'))
      body.append('Поток идёт от цели к источнику действия. Здоровье восстанавливает только способность карты.')
    if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='rebirth'||layer?.visual==='rebirthMark'))
      body.append('Знак и огонь не возвращают существо на поле. Для этого нужна способность «Перерождение».')
    if(fx?.visual==='cloak'||fx?.extra?.effect.visual==='cloak')
      body.append('Покров плавно исчезает. Скрывает от выбора цели только способность «Маскировка».')
    if(fx?.visual==='barrier'||fx?.extra?.effect.visual==='barrier')
      body.append('Руны показывают эффект. Вид защиты и её срок определяет способность карты.')
    if(group==='silence')body.append('При попадании цель сначала теряет способности, затем получает урон. Постоянные цепи берутся из мастерской.')
    else if(fx?.visual==='silence'||fx?.extra?.effect.visual==='silence')body.append('Цепи только показывают эффект. Способности цели сохраняются, если само действие их не снимает.')
    if(group!=='freeze'&&(fx?.visual==='freeze'||fx?.extra?.effect.visual==='freeze'))
      body.append('Лёд служит оформлением. Замораживает только действие заморозки.')
    if(group==='burn')body.append('Эффект появляется при добавлении уровней. В начале хода сохраняется «Завеса».')
    select('Анимация действия',{'':shared?'Стандарт игры':'Общая · '+(base?visuals[base.visual]:'Стандарт'),...visuals},own?.visual??'',
      v=>change(v?{...preset(v as ActionFx['visual']),...(fx?.spread?{spread:fx.spread}:{}),...(fx?.extra?{extra:fx.extra}:{})}:undefined))
    if(!fx)return
    function layerFields(layer:LayerFx,second:boolean,update:(value:LayerFx)=>void){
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
        if(layer.shatter!==undefined||layer.dropPulse!==undefined||fields.some(([key])=>layer[key]!==undefined)||options.some(key=>layer[key]!==undefined)){
          const reset=document.createElement('button')
          reset.type='button'
          reset.textContent='Вернуть настройки '+controls.name+' из мастерской'
          reset.onclick=()=>{
            const next={...layer}
            if(pulse)delete next.dropPulse
            if(visual==='shield')delete next.shatter
            for(const [key] of fields)delete next[key]
            for(const key of options)delete next[key]
            update(next)
          }
          body.append(reset)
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
    }
    layerFields(fx,false,change)
    const several=multi||shared&&projectile&&group!=='silence'
    if(several){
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
    select('Второй эффект',{'':'Нет',...visuals},fx.extra?.effect.visual??'',v=>{
      const next={...fx}
      if(v)next.extra={at:fx.extra?.at??'impact',effect:{...preset(v as ActionFx['visual']),sound:'off'}}
      else delete next.extra
      change(next)
    })
    const extra=fx.extra
    if(extra){
      select('Начало второго эффекта',{start:'Одновременно с первым',impact:projectile?'При попадании':'После основного движения'},extra.at,
        at=>change({...fx,extra:{...extra,at:at as 'start'|'impact'}}))
      layerFields(extra.effect,true,effect=>change({...fx,extra:{...extra,effect}}))
    }
    stop=previewAction(body,art,art.style.resolveStrike(fx),several||groupBurn,group,projectile)
  }
  box.ontoggle=()=>{if(box.open)render();else stop()}
  const current=step.fx??readActions()[group]
  title.textContent='Анимация · '+(current?visuals[current.visual]:'Стандарт')+(step.fx?'':' · общая')
}
