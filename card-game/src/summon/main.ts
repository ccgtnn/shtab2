import {Arena} from '../animation/arena'
import {deathDefaults} from '../animation/death'
import {Timeline} from '../animation/timeline'
import {SummonTable,variants,type Variant} from '../animation/summon'
import {prepare} from './art'
import {SummonAudio} from './audio'
import {draw} from './scene'

const canvas=document.querySelector('canvas')!
const message=document.querySelector('p')!
const menu=document.querySelector('details')!
const input=(id:string)=>document.querySelector<HTMLInputElement>('#'+id)!
const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
const variant=document.querySelector<HTMLSelectElement>('#variant')!
const speed=document.querySelector<HTMLSelectElement>('#speed')!
const title=document.querySelector<HTMLElement>('#title')!
const sound=new SummonAudio()

async function start(){
  const assets=await prepare()
  const ctx=canvas.getContext('2d')!
  const table=new SummonTable(new Timeline(new Arena(0),deathDefaults),[...assets.faces.keys()])
  table.onSound=event=>sound.cue(event,table.arrival)
  table.variantFor=()=>variant.value==='random'?variants[Math.floor(Math.random()*variants.length)]:undefined
  let dirty=true,customDuration=false
  let pointer:number|undefined
  let seedCount=input('count').valueAsNumber
  function resize(){
    dirty=true
    pointer=undefined
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio)
    canvas.width=Math.round(w*dpr)
    canvas.height=Math.round(h*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    table.resize(w,h,w<=640&&innerHeight>=w)
    canvas.parentElement!.style.setProperty('--hand',h-table.area.field+'px')
  }
  function controls(){
    dirty=true
    if(variant.value!=='random')table.variant=variant.value as Variant
    table.legendary=input('legendary').checked
    table.auto=input('auto').checked
    table.intro=input('intro').valueAsNumber
    input('intro').disabled=!table.legendary
    const duration=input('duration')
    duration.min=String(table.legendary?1200-table.intro:450)
    duration.max=String(table.legendary?1800-table.intro:2000)
    table.duration=duration.valueAsNumber
    sound.speed=Number(speed.value)
    input('count').value=String(table.units.length)
    title.textContent=variant.selectedOptions[0].textContent+'  ·  '+table.units.length+'/7'
    for(const slider of menu.querySelectorAll<HTMLInputElement>('input[type=range]')){
      const suffix=slider.id==='count'?'':(slider.id==='duration'||slider.id==='intro')?' мс':'%'
      slider.nextElementSibling!.textContent=slider.value+suffix
    }
  }
  function reset(){
    pointer=undefined
    sound.stop()
    table.reset(seedCount)
    controls()
  }
  menu.oninput=e=>{
    if(e.target===input('duration'))customDuration=true
    if(!customDuration&&(e.target===variant||e.target===input('legendary'))){
      controls()
      const classic=['A','B','C'].includes(variant.value)
      input('duration').value=input('legendary').checked||!classic?'1140':'620'
    }
    if(e.target===input('count')){
      seedCount=input('count').valueAsNumber
      reset()
    }else controls()
  }
  button('reset').onclick=()=>{reset();menu.open=false}
  button('replay').onclick=()=>{sound.unlock();table.replay();menu.open=false}
  button('sound').onclick=()=>{
    sound.enabled=!sound.enabled
    if(sound.enabled)sound.unlock()
    else sound.stop()
    button('sound').textContent=sound.enabled?'Звук ✓':'Тихо'
    button('sound').setAttribute('aria-pressed',String(sound.enabled))
  }
  function point(e:PointerEvent){
    const b=canvas.getBoundingClientRect()
    return {x:e.clientX-b.left,y:e.clientY-b.top}
  }
  function cancel(){
    pointer=undefined
    table.cancel()
  }
  canvas.onpointerdown=e=>{
    if(menu.open){menu.open=false;return}
    if(!e.isPrimary||pointer!==undefined||e.button!==0)return
    const p=point(e),id=table.motion.hit(p.x,p.y)
    if(id===undefined||p.y<table.area.field)return
    sound.unlock()
    if(!table.begin(id,p,e.pointerType!=='mouse'))return
    pointer=e.pointerId
    canvas.setPointerCapture(pointer)
  }
  canvas.onpointermove=e=>{
    if(pointer===e.pointerId)table.move(point(e),e.pointerType!=='mouse')
  }
  canvas.onpointerup=e=>{
    if(pointer!==e.pointerId)return
    pointer=undefined
    table.move(point(e),e.pointerType!=='mouse')
    table.drop()
    controls()
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(pointer===e.pointerId)cancel()}
  canvas.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;cancel()}})
  window.addEventListener('blur',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel();sound.stop()}})
  resize()
  reset()
  new ResizeObserver(resize).observe(canvas)
  let previous=performance.now(),clock=0
  function frame(now:number){
    const dt=Math.max(0,Math.min(64,now-previous))*sound.speed
    previous=now
    requestAnimationFrame(frame)
    if(document.hidden)return
    if(!dirty&&!(table.auto&&table.replayable)&&!table.floating&&!table.arrival&&!table.motion.active)return
    dirty=false
    clock+=dt/1000
    table.advance(dt)
    const hint=table.arrival?table.arrival.variant+' · '+table.arrival.unit.card.name:
      table.units.length===7?'Ряд заполнен · Измените количество в меню':
      table.drag?table.gap?'Отпустите для призыва':'Выберите место в ряду':
      'Перетащите карту '+(table.units.length?'в союзный ряд':'в центр круга')
    if(message.textContent!==hint)message.textContent=hint
    button('replay').disabled=!table.replayable
    draw(ctx,table,assets,clock,input('strength').valueAsNumber/100,input('shake').valueAsNumber/100,input('dark').valueAsNumber/100)
  }
  requestAnimationFrame(frame)
}
start().catch(error=>{message.textContent='Ошибка загрузки песочницы';console.error(error)})
