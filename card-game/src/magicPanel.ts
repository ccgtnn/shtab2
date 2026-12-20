import {magicSharing} from './magicSharing.ts'
import {arcs,flames} from './domain/magicFx.ts'
import type {Spell as Electric} from './animation/magic'
import type {FireKind} from './animation/firePath'
import type {Arena} from './animation/arena'
import type {Timeline} from './animation/timeline'
import type {Impact} from './animation/presets'
import type {Material} from './animation/material'
import type {Settings} from './scene/aim'

import {isFrost,type School} from './animation/frost.ts'
import {iceFiles} from './iceProfile.ts'
import {isIce as frozen,type IceKind} from './animation/ice.ts'
type Spell=Electric|FireKind|IceKind|School
const burning=(kind:string):kind is FireKind=>kind==='fireball'||kind==='meteor'
type Request={kind:Spell,power:number,demo:boolean,quick?:boolean}
export function magicPanel(arena:Arena,timeline:Timeline,available:boolean,
  prepare:(demo:boolean,wounded:boolean)=>void,aim:()=>void,finish:(ok:boolean)=>void,
  settings:()=>{params:Impact,material?:Material,interval:number},
  ready:(launch:()=>void,fire:boolean)=>void=launch=>launch(),
  loadFire?:()=>void,fireAvailable=true,levels?:()=>number[]){
  const select=document.querySelector<HTMLSelectElement>('#spell')!
  const power=document.querySelector<HTMLInputElement>('#magic-power')!
  const fresh=document.querySelector<HTMLInputElement>('#fresh-magic')!
  const info=document.querySelector<HTMLElement>('#magic-info')!
  const start=document.querySelector<HTMLButtonElement>('#cast')!
  const repeat=document.querySelector<HTMLButtonElement>('#recast')!
  const seed=document.querySelector<HTMLInputElement>('#chain-seed')!
  const flight=document.querySelector<HTMLInputElement>('#ice-time')!
  const options=document.getElementById('ice-options')!
  const quick=document.getElementById('ice-quick')!
  const duration=()=>{document.getElementById('ice-ms')!.textContent=flight.value+' мс'}
  const syncMagic=magicSharing(select,power,levels)
  const files=iceFiles(select,flight,power,fresh,()=>{
    duration()
    describe()
    repeat.disabled=true
  })
  flight.oninput=()=>{duration();files.clear()}
  duration()
  const describe=()=>{
    files.sync()
    syncMagic()
    duration()
    const group=isFrost(select.value)
    const ice=group||frozen(select.value)
    options.hidden=quick.hidden=files.panel.hidden=!ice
    files.clear()
    document.getElementById('weight')!.hidden=ice
    document.querySelector('h1')!.textContent=ice?'Магия льда':'Арена удара'
    for(const button of quick.querySelectorAll<HTMLButtonElement>('button')){
      button.setAttribute('aria-pressed',String(button.dataset.ice===select.value))
    }
    document.querySelector<HTMLElement>('#bolt-audio')!.hidden=select.value!=='bolt'
    document.querySelector<HTMLElement>('#chain-random')!.hidden=select.value!=='chain'
    document.querySelector('#magic-percent')!.textContent=power.value+'%'
    start.disabled=ice?false:burning(select.value)?!fireAvailable:!available
    info.textContent=start.disabled?'Текстуры недоступны. Попробуйте обновить страницу.':
      group?'Для повтора выбери эффект в шапке. «В конструктор» сохранит настройки этого варианта в браузере.':
      ice?'«Запустить» — выбери врага от лица героя. Кнопки в шапке показывают клич отряда без урона.':
      select.value==='tempest'?'Удар по всем живым существам противника.':
      'Нажмите на врага или протяните стрелку от своего героя. Пустое поле отменяет выбор.'
  }
  power.oninput=describe
  select.onchange=()=>{
    describe()
    if(burning(select.value))loadFire?.()
  }
  describe()
  let current:Request,last:(Request & {to:number,count:number})|undefined
  function cast(to:number){
    const {kind,power}=current
    const {params,material,interval}=settings()
    let ok=false
    if(isFrost(kind)){
      timeline.ice.shot=undefined
      ok=timeline.frost.start(arena,files.frost(kind))
    }else if(frozen(kind)){
      timeline.frost.reset()
      const row=arena.row(0)
      const from=current.quick&&row.length?row[Math.floor(row.length*.2)]:arena.ownHero
      ok=timeline.ice.start(arena,from,to,kind,power,flight.valueAsNumber)
    }else if(kind==='chain'){
      if(arena.canTarget(to)){
        const value=timeline.chains.start('lightning',interval,params,material,power,to,
          seed.value===''?undefined:seed.valueAsNumber)
        document.querySelector('#chain-last')!.textContent='Последний seed · '+value
        ok=true
      }
    }else ok=timeline.startSpell(kind,to,power,params,material)
    if(ok){
      last={...current,to,count:arena.count}
      repeat.disabled=false
    }
    finish(ok)
  }
  function launch(request:Request,to?:number){
    if(request.kind==='chain'&&!seed.reportValidity())return
    document.querySelector<HTMLDetailsElement>('#tuning')!.open=false
    ready(()=>begin(request,to),burning(request.kind))
  }
  function begin(request:Request,to?:number){
    current=request
    prepare(request.demo,request.kind==='tempest')
    if(arena.paused||arena.closed)return finish(false)
    if(isFrost(request.kind))cast(-1)
    else if(request.quick){
      const enemies=arena.row(1)
      cast(enemies[Math.floor(enemies.length*.8)]??arena.enemyHero)
    }else if(request.kind==='tempest')cast(-1)
    else if(to!==undefined)cast(to)
    else aim()
  }
  start.onclick=()=>launch({kind:select.value as Spell,power:power.valueAsNumber/100,demo:fresh.checked})
  repeat.onclick=()=>{
    if(!last)return
    if(select.value!==last.kind){
      select.value=last.kind
      describe()
    }
    fresh.checked=last.demo
    launch({...last,power:power.valueAsNumber/100},last.demo||last.count===arena.count?last.to:undefined)
  }
  function show(kind:IceKind|School,auto=false){
    select.value=kind
    describe()
    const request={kind,power:power.valueAsNumber/100,demo:fresh.checked,quick:true}
    if(auto)begin(request)
    else launch(request)
  }
  for(const button of quick.querySelectorAll<HTMLButtonElement>('button')){
    button.onclick=()=>show(button.dataset.ice as IceKind|School)
  }
  function previewIce(){
    const params=new URLSearchParams(location.search)
    const spell=params.get('magic')??''
    if(Object.hasOwn(arcs,spell)||Object.hasOwn(flames,spell)){
      document.getElementById('magic-tab')!.click()
      select.value=spell
      select.dispatchEvent(new Event('change'))
      document.querySelector<HTMLDetailsElement>('#tuning')!.open=true
      return
    }
    const chosen=params.get('ice')??''
    const group=document.body.hasAttribute('data-frost-lab')
    if(!group&&!document.body.hasAttribute('data-ice-lab')&&!isFrost(chosen)&&!frozen(chosen))return
    document.title='VoidBreakers II · Магия льда'
    document.getElementById('magic-tab')!.click()
    if(isFrost(chosen)||frozen(chosen)){
      show(chosen,true)
      document.querySelector<HTMLDetailsElement>('#tuning')!.open=true
      return
    }
    if(group)return show('wave',true)
    show('snow',true)
  }
  return {cast,previewIce,arrow:(style:Settings,kind=current?.kind):Settings=>({...style,style:'energy',palette:burning(kind)?'gold':'ice',intensity:100})}
}
