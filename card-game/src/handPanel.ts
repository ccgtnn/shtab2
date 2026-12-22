import {SummonOverlay} from './scene/summon'
import type {Effects} from './summon/art'
import {Hand,type Card,type CardSpell} from './domain/cards'
import {handArea,type HandArea} from './animation/handLayout'
import type {Timeline} from './animation/timeline'
import {colors,type Textures} from './workshop/render'
import {HandLayer} from './scene/hand'
import {handInput} from './handInput'

type LabSpell=Exclude<CardSpell,'silence'>
type Sample=Card & {sampleColor:keyof typeof colors,legend?:boolean}
const demo:Sample[]=[
  {kind:'creature',name:'Ловчий Бездны',art:'02',sampleColor:'Фиолетовый',cost:2,attack:3,health:2,description:'При атаке наносит 3 урона цели.'},
  {kind:'spell',spell:'fireball',name:'Огненный шар',art:'core',sampleColor:'Багровый',cost:3,description:'Наносит 3 урона выбранному врагу.'},
  {kind:'creature',name:'Стальной страж',art:'12',sampleColor:'Бирюзовый',cost:4,attack:2,health:6,description:'Его броня держит удар.'},
  {kind:'spell',spell:'judgment',name:'Кара небесная',art:'orb',sampleColor:'Фиолетовый',legend:true,cost:5,description:'Первый разряд наносит 5 урона.'},
  {kind:'creature',name:'Каменный исполин',art:'08',sampleColor:'Бирюзовый',legend:true,cost:6,attack:6,health:7,description:'Бьёт на 6 урона.'},
  {kind:'spell',spell:'meteor',name:'Метеорит',art:'rock',sampleColor:'Багровый',legend:true,cost:6,description:'Наносит 6 урона выбранному вражескому отряду.'},
  {kind:'creature',name:'Хранитель врат',art:'01',sampleColor:'Багровый',cost:3,attack:2,health:4,description:'На страже прохода между мирами.'},
  {kind:'spell',spell:'spark',name:'Разряд',art:'flash',sampleColor:'Бирюзовый',cost:1,description:'Наносит 1 урон выбранному врагу.'},
  {kind:'creature',name:'Железный дозор',art:'13',sampleColor:'Фиолетовый',cost:5,attack:5,health:4,description:'Держит пост до конца битвы.'},
  {kind:'creature',name:'Скиталец',art:'06',sampleColor:'Багровый',cost:1,attack:1,health:2,description:'Идёт по следам разлома.'},
]

export function handPanel(field:HTMLElement,timeline:Timeline,art:Map<string,HTMLImageElement|HTMLCanvasElement>,
  frames:Textures,resize:()=>void,render:()=>void,casting:{
    fx:Effects
    local:(e:PointerEvent)=>{x:number,y:number}
    warm:(kind:LabSpell)=>Promise<void>|undefined
    target:(event:PointerEvent)=>number
    available:(kind:LabSpell,to:number)=>boolean
    launch:(kind:LabSpell,to:number)=>boolean
    begin:()=>void
  }){
  const motion=timeline.hand
  const hand=new Hand()
  const layer=new HandLayer(frames)
  const samples=demo.filter(c=>art.has(c.art))
  for(const card of samples)layer.prepare(card,art.get(card.art)!,colors[card.sampleColor],!!card.legend)
  const summon=timeline.summon
  const overlay=new SummonOverlay(field,casting.fx)
  for(const card of samples){
    if(card.kind!=='creature')continue
    const {mini,full}=layer.surfaces(card)
    overlay.faces.set(card,{image:art.get(card.art) as HTMLImageElement,mini,full,gold:full,color:colors[card.sampleColor]})
  }
  const show=document.querySelector<HTMLInputElement>('#hand-show')!
  const count=document.querySelector<HTMLInputElement>('#hand-count')!
  const value=document.querySelector<HTMLOutputElement>('#hand-value')!
  const remove=document.querySelector<HTMLButtonElement>('#hand-remove')!
  const draw=document.querySelector<HTMLButtonElement>('#hand-draw')!
  const mana=document.querySelector<HTMLInputElement>('#hand-mana')!
  const amount=document.querySelector<HTMLOutputElement>('#mana-value')!
  let area:HandArea,selected:number|undefined,next=0
  function update(){
    mana.value=amount.value=String(hand.mana)
    const n=hand.cards.length
    count.value=value.value=String(n)
    draw.disabled=n===10
    remove.disabled=n===0
    remove.textContent=selected===undefined?'Убрать последнюю':'Убрать выбранную'
  }
  let aiming:{id:number,kind:LabSpell,event:PointerEvent}|undefined
  let audio:Promise<void>|undefined
  let generation=0
  const pending=new Set<number>()
  function end(event?:PointerEvent){
    if(summon.drag){
      if(event&&summon.drop(hand,casting.local(event))){
        selected=undefined
        update()
        refresh()
      }else{
        summon.cancel()
        render()
      }
      return
    }
    const request=aiming
    aiming=undefined
    motion.lift()
    if(!request||!event)return
    const {id,kind}=request
    const to=casting.target(event)
    if(!casting.available(kind,to))return
    const token=generation
    pending.add(id)
    // Decoding can finish after a reset, a death, a mana change or another cast.
    function confirm(){
      if(token!==generation)return
      pending.delete(id)
      if(!hand.play(id,spell=>spell!=='silence'&&casting.launch(spell,to)))return
      motion.consume(id)
      if(selected===id)selected=undefined
      update()
      refresh()
    }
    if(audio)void audio.then(confirm,confirm)
    else confirm()
  }
  function playable(id:number){
    const kind=hand.spell(id)
    if(kind&&kind!=='silence'&&!pending.has(id)&&timeline.points.some((_,i)=>casting.available(kind,i)))return kind
  }
  const cancel=handInput(field,motion,()=>show.checked?timeline.height:Infinity,{
    select(id){
      const kind=hand.spell(id)
      selected=id
      audio=kind&&kind!=='silence'?casting.warm(kind):undefined
      update()
      render()
    },
    aim(id,event){
      if(summon.drag||hand.creature(id)){
        const begin=!summon.drag
        const ok=summon.aim(hand,id,casting.local(event),event.pointerType!=='mouse',area)
        if(begin&&ok)casting.begin()
        render()
        return ok
      }
      const kind=playable(id)
      if(!kind){
        end()
        return false
      }
      if(!aiming){
        casting.begin()
        motion.lift(id)
      }
      aiming={id,kind,event}
      render()
      return true
    },
    end,
  },render)
  function interrupt(){
    generation++
    pending.clear()
    cancel()
  }
  function setMana(n:number){
    hand.setMana(n)
    update()
    render()
  }
  mana.oninput=()=>setMana(mana.valueAsNumber)
  document.querySelector<HTMLButtonElement>('#mana-restore')!.onclick=()=>setMana(10)
  const phone=()=>innerWidth<=640&&innerHeight>=innerWidth
  function layout(){
    area=handArea(field.clientWidth,field.clientHeight,phone(),hand.cards.length)
    layer.visible=show.checked
    if(show.checked){
      motion.sync(hand.cards,area)
    }else interrupt()
    return show.checked?area.field:area.h
  }
  function set(n:number){
    while(hand.cards.length<Math.min(n,10))hand.add(samples[next++%samples.length])
    while(hand.cards.length>Math.max(0,n))hand.remove()
    if(!hand.cards.some(c=>c.id===selected))selected=undefined
    update()
  }
  const portrait=()=>area.w<area.h||(show.checked&&phone())
  function refresh(){
    if(!phone()&&show.checked!==layer.visible)return resize()
    const height=layout()
    if(phone())timeline.setFieldHeight(height,portrait())
    render()
  }
  function change(n:number){
    set(n)
    show.checked=true
    refresh()
  }
  show.onchange=refresh
  count.oninput=()=>change(Number(count.value))
  draw.onclick=()=>change(hand.cards.length+1)
  remove.onclick=()=>{
    hand.remove(selected)
    change(hand.cards.length)
  }
  document.querySelector<HTMLButtonElement>('#hand-fill')!.onclick=()=>change(10)
  document.querySelector<HTMLButtonElement>('#hand-clear')!.onclick=()=>change(0)
  set(Number(count.value))
  let lastHeight=0
  return {layer,layout,portrait,interrupt,get mana(){return hand.mana},get aiming(){return aiming},get baseHeight(){return area.baseHeight},draw(x:number,y:number){
    if(lastHeight!==timeline.height){
      lastHeight=timeline.height
      field.parentElement!.style.setProperty('--middle',lastHeight/2+'px')
    }
    layer.position.set(-x,-y)
    layer.draw(motion,id=>!!playable(id)||summon.available(hand,id),selected,summon.floating?.id)
    overlay.draw(summon,area,timeline.height,x,y)
    return layer.visible&&motion.previews.size>0
  }}
}
