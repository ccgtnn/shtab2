import {Hand,type Card} from './domain/cards'
import {handArea,type HandArea} from './animation/handLayout'
import type {Timeline} from './animation/timeline'
import {HandLayer} from './scene/hand'
import {handInput} from './handInput'

const demo:Card[]=[
  {kind:'creature',name:'Ловчий Бездны',art:'02',cost:2,attack:3,health:2,description:'При атаке наносит 3 урона цели.'},
  {kind:'spell',name:'Огненный шар',art:'core',cost:3,description:'Наносит 3 урона выбранному врагу.'},
  {kind:'creature',name:'Стальной страж',art:'12',cost:4,attack:2,health:6,description:'Его броня держит удар.'},
  {kind:'spell',name:'Кара небесная',art:'orb',cost:5,description:'Первый разряд наносит 5 урона.'},
  {kind:'creature',name:'Каменный исполин',art:'08',cost:6,attack:6,health:7,description:'Бьёт на 6 урона.'},
  {kind:'spell',name:'Метеорит',art:'rock',cost:6,description:'Наносит 6 урона одной цели.'},
  {kind:'creature',name:'Хранитель врат',art:'01',cost:3,attack:2,health:4,description:'На страже прохода между мирами.'},
  {kind:'spell',name:'Разряд',art:'flash',cost:1,description:'Наносит 1 урон выбранному врагу.'},
  {kind:'creature',name:'Железный дозор',art:'13',cost:5,attack:5,health:4,description:'Держит пост до конца битвы.'},
  {kind:'creature',name:'Скиталец',art:'06',cost:1,attack:1,health:2,description:'Идёт по следам разлома.'},
]

export function handPanel(field:HTMLElement,timeline:Timeline,art:Map<string,HTMLImageElement|HTMLCanvasElement>,
  resize:()=>void,render:()=>void){
  const motion=timeline.hand
  const hand=new Hand()
  const layer=new HandLayer()
  const samples=demo.filter(c=>art.has(c.art))
  const show=document.querySelector<HTMLInputElement>('#hand-show')!
  const count=document.querySelector<HTMLInputElement>('#hand-count')!
  const value=document.querySelector<HTMLOutputElement>('#hand-value')!
  const remove=document.querySelector<HTMLButtonElement>('#hand-remove')!
  const draw=document.querySelector<HTMLButtonElement>('#hand-draw')!
  let area:HandArea,selected:number|undefined,next=0
  function update(){
    const n=hand.cards.length
    count.value=value.value=String(n)
    draw.disabled=n===10
    remove.disabled=n===0
    remove.textContent=selected===undefined?'Убрать последнюю':'Убрать выбранную'
  }
  const cancel=handInput(field,motion,()=>show.checked?timeline.height:Infinity,id=>{
    if(selected===id)return
    selected=id
    update()
    render()
  })
  const phone=()=>innerWidth<=640&&innerHeight>=innerWidth
  function layout(){
    area=handArea(field.clientWidth,field.clientHeight,phone(),hand.cards.length)
    layer.visible=show.checked
    if(show.checked){
      for(const {card} of hand.cards)layer.prepare(card,art.get(card.art)!)
      motion.sync(hand.cards,area)
    }else cancel()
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
  return {layer,layout,portrait,get baseHeight(){return area.baseHeight},draw(x:number,y:number){
    if(lastHeight!==timeline.height){
      lastHeight=timeline.height
      field.parentElement!.style.setProperty('--middle',lastHeight/2+'px')
    }
    layer.position.set(-x,-y)
    layer.draw(motion,selected)
    return layer.visible&&motion.previews.size>0
  }}
}
