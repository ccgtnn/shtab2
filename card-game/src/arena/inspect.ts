import {heroSlot} from './heroHud.ts'
import {secretIndex,type SecretTarget} from './secretTarget.ts'
import type {CardInstance} from '../domain/cards.ts'
import {total} from "../domain/effects/groupStats.ts"
import {abilities} from "../workshop/cardText.ts"
export {abilities,cardText} from "../workshop/cardText.ts"
import {besideCursor,handPreview} from '../animation/handLayout.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'
export function unitBox(b:Board,p:{x:number,y:number,r:number}){
  const box=b.phone?besideCursor(b.hand,p.x,p.y):handPreview(b.hand)
  if(!b.phone){
    const room=Math.max(p.x,b.w-p.x)-p.r-21
    const scale=Math.min(1,Math.max(1,room)/box.width)
    box.width*=scale
    box.height*=scale
  }
  const distance=p.r+12+box.width/2
  const right=p.x+distance,left=p.x-distance
  const edge=box.height/2+8
  const y=Math.max(edge,Math.min((b.phone?b.h:b.hand.field)-edge,p.y))
  if(right+box.width/2<=b.w-8)return {...box,x:right,y}
  if(left-box.width/2>=8)return {...box,x:left,y}
  // On portrait screens reserve the wider vertical gap above or below the unit.
  const above=p.y>b.h/2
  const height=Math.min(box.height,Math.max(1,(above?p.y:b.h-p.y)-p.r-20))
  const width=box.width*height/box.height
  return {width,height,x:box.x,y:p.y+(above?-1:1)*(p.r+12+height/2)}
}

// During PvE automation the human is the rival, shown along the bottom edge.
export function humanSlot(g:Match,b:Board,x:number,y:number){
  if(!b.activeTop||g.arena.finished||g.duel?.rival.seat!==0)return
  const i=b.cards.findIndex(p=>Math.abs(x-p.x)<=p.width/2&&Math.abs(y-p.y)<=p.height/2)
  return g.duel.rival.hand.cards[i]
}

// Right press never starts a drag or takes part in selecting an attack target.
export function inspection(canvas:HTMLCanvasElement,match:Match,art:Art){
  let board:Board
  let preview:HTMLCanvasElement|undefined
  let owner:number|undefined
  const stage=canvas.parentElement!
  let held:CardInstance|undefined
  let bottom:SecretTarget
  let secret:{pointer:number,hero:number,card:CardInstance['card'],index:number}|undefined
  const humanHero=()=>board.activeTop?match.arena.enemyHero:match.arena.ownHero
  let menu=false
  function close(){
    preview?.remove()
    preview=undefined
    owner=undefined
    held=undefined
    secret=undefined
  }
  function at(e:MouseEvent){
    const r=canvas.getBoundingClientRect()
    const x=e.clientX-r.left,y=e.clientY-r.top
    if(y>=board.hand.field)return
    for(const side of [0,1] as const)for(const id of match.arena.row(side)){
      const p=match.field.points[id]
      if(p&&Math.hypot(p.x-x,p.y-y)<=p.r)return id
    }
  }
  // Only the lower portrait belongs to the viewer, including during an AI turn.
  stage.addEventListener('pointerdown',e=>{
    if(!board||!bottom?.slots.length||!e.isPrimary||match.choosing||match.arena.finished)return
    if(e.target!==canvas&&!(board.activeTop&&e.target===stage))return
    const touch=e.pointerType==='touch'
    if(!touch&&e.button!==2)return
    const rect=canvas.getBoundingClientRect()
    const index=secretIndex(bottom,e.clientX-rect.left,e.clientY-rect.top,touch?7:3)
    if(index===undefined)return
    const hero=humanHero(),card=match.secrets.at(hero,index)
    if(!card)return
    e.preventDefault()
    e.stopPropagation()
    close()
    menu=true
    secret={pointer:e.pointerId,hero,card,index}
    const side=board.sides.find(s=>!s.top)!
    const left=heroSlot(board,side,'weapon'),right=heroSlot(board,side,'power')
    const radius=board.phone?bottom.r*1.2:Math.max(bottom.r,
      bottom.x-left.x+left.r,right.x+right.r-bottom.x)
    const {x,y,width,height}=unitBox(board,{...bottom,r:radius})
    preview=art.choiceSurface(card).preview()
    preview.className='unitPreview'
    Object.assign(preview.style,{width:width+'px',height:height+'px',
      transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%)'})
    stage.append(preview)
    stage.setPointerCapture(e.pointerId)
  },true)
  window.addEventListener('pointerup',e=>{if(e.pointerId===secret?.pointer)close()},true)
  stage.addEventListener('pointerdown',e=>{
    if(!board||(!board.activeTop&&e.target!==canvas))return
    menu=false
    if(e.pointerType!=='mouse'||e.button!==2||!e.isPrimary)return
    const r=canvas.getBoundingClientRect(),x0=e.clientX-r.left,y0=e.clientY-r.top
    const item=humanSlot(match,board,x0,y0)
    if(item){
      menu=true
      e.preventDefault()
      close()
      held=item
      const box=besideCursor(board.hand,x0,y0)
      const bonus=match.arena.row(1).reduce((n,id)=>n+(match.states.get(id).spellPower??0),0)
      preview=art.handSurface(item).preview(bonus,match.duel!.rival.hand.cost(item.card))
      preview.className='unitPreview'
      Object.assign(preview.style,{width:box.width+'px',height:box.height+'px',
        transform:'translate('+box.x+'px,'+box.y+'px) translate(-50%,-50%)'})
      stage.append(preview)
      stage.setPointerCapture(e.pointerId)
      return
    }
    const id=at(e)
    if(id===undefined)return
    menu=true
    e.preventDefault()
    close()
    owner=id
    const {x,y,width,height}=unitBox(board,match.field.points[id])
    const bonus=match.arena.bonus(id)
    const state=match.states.get(id)
    const text=abilities(state,undefined,true)
    const base=(state.copiedHealth??match.arena.baseHP[id])+(state.growth??0)+total(state.deltas,'health')
    const extra=match.arena.maxHealth(id)-Math.max(1,base)
    preview=art.unitCard(match.arena,id,state,[text,state.growth&&'+'+state.growth+' к здоровью',bonus.attack&&'Аура: +'+bonus.attack+(extra?'/+'+extra:' к атаке'),bonus.charge&&'Рывок от ауры',bonus.rush&&'Натиск от ауры'].filter(Boolean).join(' · '))
    preview.className='unitPreview'
    Object.assign(preview.style,{width:width+'px',height:height+'px',
      transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%)'})
    canvas.parentElement!.append(preview)
    if(board.activeTop)stage.setPointerCapture(e.pointerId)
    else canvas.setPointerCapture(e.pointerId)
  })
  stage.addEventListener('contextmenu',e=>{
    if(!board)return
    if(menu||at(e)!==undefined)e.preventDefault()
    menu=false
  })
  window.addEventListener('mouseup',e=>{if(e.button===2)close()},true)
  for(const name of ['pointercancel','lostpointercapture'])stage.addEventListener(name,close)
  window.addEventListener('blur',close)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
  document.addEventListener('visibilitychange',close)
  return {
    layout(b:Board,target:SecretTarget){
      bottom=target
      if(secret&&b.activeTop===board.activeTop&&b.w===board.w&&b.h===board.h&&
        humanHero()===secret.hero&&!match.arena.finished){board=b;return}
      if(!held||!b.activeTop||match.arena.finished||!match.duel?.rival.hand.cards.includes(held)||
         b.w!==board.w||b.h!==board.h)close()
      board=b
    },
    sync(){
      if(owner!==undefined&&!match.arena.shown[owner])close()
      if(secret&&(match.arena.finished||humanHero()!==secret.hero||
        match.secrets.at(secret.hero,secret.index)!==secret.card))close()
    }
  }
}
