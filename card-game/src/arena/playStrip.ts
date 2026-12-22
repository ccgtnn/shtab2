import {get,showHistory} from './duelUi.ts'
import {railLayout,recentPlays} from './recentPlays.ts'
import {cardText} from '../workshop/cardText.ts'
import type {Match} from './match.ts'
import type {Board} from './layout.ts'
import type {Art} from './assets.ts'
import './playStrip.css'

type Play=ReturnType<typeof recentPlays>[number]
function portrait(play:Play,index:number,art:Art,pve:boolean){
  const {card,first}=play
  const owner=pve?(first?'Вы':'ИИ'):(first?'Игрок 1':'Игрок 2')
  const button=document.createElement('button')
  button.className='playedIcon '+(first?'first':'second')
  button.dataset.rank=String(index+1)
  button.setAttribute('aria-label',owner+' · '+(card?.name??'Секрет'))
  if(card){
    const image=art.thumbnail(card.art)
    const thumb=document.createElement('img')
    thumb.alt=''
    thumb.draggable=false
    thumb.src=image.src
    button.append(thumb)
  }else button.textContent='?'
  return button
}

export function playStrip(stage:HTMLElement,g:Match,art:Art,pve:boolean){
  const rail=document.createElement('aside'),peek=document.createElement('aside')
  rail.setAttribute('aria-label','Сыгранные карты, сначала последние')
  peek.className='playedPeek'
  stage.append(rail,peek)
  const current=()=>recentPlays(g.plays.entries,g.duel?.active.seat?g.arena.enemyHero:g.arena.ownHero)
  function open(selected=0){
    peek.replaceChildren()
    const info=get<HTMLDialogElement>('info')
    showHistory(info,g)
    const plays=current()
    if(!plays.length)return
    const grid=document.createElement('section'),detail=document.createElement('p')
    grid.className='playedGrid'
    const title=document.createElement('h2')
    title.textContent='Сыгранные карты · сначала последние'
    const buttons=plays.map((play,i)=>{
      const button=portrait(play,i,art,pve)
      button.onclick=()=>{
        for(const item of buttons)item.setAttribute('aria-pressed',String(item===button))
        const card=play.card
        const text=card&&cardText(card,true)
        detail.textContent=button.getAttribute('aria-label')+(text?' · '+text:'')
      }
      return button
    })
    grid.append(...buttons)
    info.querySelector('div')!.prepend(title,grid,detail)
    buttons[selected]?.click()
  }
  get('log').onclick=()=>open()
  let previous:Play[]=[],geometry=''
  return (b:Board)=>{
    const slots=railLayout(b,!g.duel)
    const plays=slots.length?current():[]
    const key=JSON.stringify(slots)
    if(key===geometry&&plays.length===previous.length&&plays.every((p,i)=>
      p.card===previous[i].card&&p.first===previous[i].first))return
    geometry=key
    previous=plays
    peek.replaceChildren()
    rail.replaceChildren()
    for(const [i,play] of plays.entries()){
      if(!slots[i])break
      const {x,y,size}=slots[i]
      const button=portrait(play,i,art,pve)
      Object.assign(button.style,{left:x+'px',top:y+'px',width:size+'px'})
      const show=()=>{
        peek.replaceChildren()
        const label=document.createElement('strong')
        label.textContent=button.getAttribute('aria-label')
        peek.append(label)
        if(play.card)peek.append(art.choiceSurface(play.card).preview())
        peek.style.left=Math.max(x+size/2+15,b.rail)+'px'
        peek.style.top=Math.max(6,Math.min(y-peek.offsetHeight/2,b.h-peek.offsetHeight-6))+'px'
      }
      button.onmouseenter=button.onfocus=show
      button.onmouseleave=button.onblur=()=>peek.replaceChildren()
      button.onclick=()=>open(i)
      rail.append(button)
    }
  }
}
