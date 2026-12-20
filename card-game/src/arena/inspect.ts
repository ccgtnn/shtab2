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

// Right press never starts a drag or takes part in selecting an attack target.
export function inspection(canvas:HTMLCanvasElement,match:Match,art:Art){
  let board:Board
  let preview:HTMLCanvasElement|undefined
  let owner:number|undefined
  let menu=false
  function close(){
    preview?.remove()
    preview=undefined
    owner=undefined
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
  canvas.addEventListener('pointerdown',e=>{
    menu=false
    if(e.pointerType!=='mouse'||e.button!==2||!e.isPrimary)return
    const id=at(e)
    if(id===undefined)return
    menu=true
    e.preventDefault()
    close()
    owner=id
    const {x,y,width,height}=unitBox(board,match.field.points[id])
    const bonus=match.arena.bonus(id)
    const state=match.states.get(id)
    const text=abilities(state.burn?{...state,burn:0}:state,undefined,true)
    const base=(state.copiedHealth??match.arena.baseHP[id])+(state.growth??0)+total(state.deltas,'health')
    const extra=match.arena.maxHealth(id)-Math.max(1,base)
    preview=art.unitCard(match.arena,id,state,[text,state.growth&&'+'+state.growth+' к здоровью',bonus.attack&&'Аура: +'+bonus.attack+(extra?'/+'+extra:' к атаке'),bonus.charge&&'Рывок от ауры'].filter(Boolean).join(' · '))
    preview.className='unitPreview'
    Object.assign(preview.style,{width:width+'px',height:height+'px',
      transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%)'})
    canvas.parentElement!.append(preview)
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('contextmenu',e=>{
    if(menu||at(e)!==undefined)e.preventDefault()
    menu=false
  })
  window.addEventListener('mouseup',e=>{if(e.button===2)close()},true)
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,close)
  window.addEventListener('blur',close)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
  document.addEventListener('visibilitychange',close)
  return {layout(b:Board){close();board=b},sync(){if(owner!==undefined&&!match.arena.shown[owner])close()}}
}
