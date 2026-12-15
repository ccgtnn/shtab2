import type {Spell as Electric} from './animation/magic'
import type {FireKind} from './animation/firePath'
import type {Arena} from './animation/arena'
import type {Timeline} from './animation/timeline'
import type {Impact} from './animation/presets'
import type {Material} from './animation/material'
import type {Settings} from './scene/aim'

type Spell=Electric|FireKind
const burning=(kind:string):kind is FireKind=>kind==='fireball'||kind==='meteor'
type Request={kind:Spell,power:number,demo:boolean}
export function magicPanel(arena:Arena,timeline:Timeline,available:boolean,
  prepare:(demo:boolean,wounded:boolean)=>void,aim:()=>void,finish:(ok:boolean)=>void,
  settings:()=>{params:Impact,material?:Material,interval:number},
  ready:(launch:()=>void,fire:boolean)=>void=launch=>launch(),
  loadFire?:()=>void,fireAvailable=true){
  const select=document.querySelector<HTMLSelectElement>('#spell')!
  const power=document.querySelector<HTMLInputElement>('#magic-power')!
  const fresh=document.querySelector<HTMLInputElement>('#fresh-magic')!
  const info=document.querySelector<HTMLElement>('#magic-info')!
  const start=document.querySelector<HTMLButtonElement>('#cast')!
  const repeat=document.querySelector<HTMLButtonElement>('#recast')!
  const seed=document.querySelector<HTMLInputElement>('#chain-seed')!
  const describe=()=>{
    document.querySelector<HTMLElement>('#bolt-audio')!.hidden=select.value!=='bolt'
    document.querySelector<HTMLElement>('#chain-random')!.hidden=select.value!=='chain'
    document.querySelector('#magic-percent')!.textContent=power.value+'%'
    start.disabled=burning(select.value)?!fireAvailable:!available
    info.textContent=start.disabled?'Текстуры недоступны. Попробуйте обновить страницу.':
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
    const {kind,power,demo}=current
    const {params,material,interval}=settings()
    let ok=false
    if(kind==='chain'){
      if(arena.canTarget(to)){
        const value=timeline.chains.start('lightning',interval,params,material,power,to,
          seed.value===''?undefined:seed.valueAsNumber)
        document.querySelector('#chain-last')!.textContent='Последний seed · '+value
        ok=true
      }
    }else if(burning(kind))ok=timeline.fire.start(arena,timeline.points,kind,to,power,params,material)
    else ok=timeline.magic.start(arena,timeline.points,kind,to,power,params,material)
    if(ok){
      last={kind,power,demo,to,count:arena.count}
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
    if(request.kind==='tempest')cast(-1)
    else if(to!==undefined)cast(to)
    else aim()
  }
  start.onclick=()=>launch({kind:select.value as Spell,power:power.valueAsNumber/100,demo:fresh.checked})
  repeat.onclick=()=>{
    if(!last)return
    select.value=last.kind
    fresh.checked=last.demo
    describe()
    launch({...last,power:power.valueAsNumber/100},last.demo||last.count===arena.count?last.to:undefined)
  }
  return {cast,arrow:(style:Settings):Settings=>({...style,style:'energy',palette:burning(current?.kind)?'gold':'ice',intensity:100})}
}
