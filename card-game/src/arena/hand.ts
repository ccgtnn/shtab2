import {fireAudio,unlockImpact} from '../audio.ts'
import type {targeting} from './targeting.ts'
import type {Match} from './match.ts'
import {handInput} from '../handInput.ts'
import type {Art} from './assets.ts'
import {fit,type Board} from './layout.ts'

export function arenaHand(canvas:HTMLCanvasElement,art:Art,wake:()=>void,match:Match,update:()=>void,aim:ReturnType<typeof targeting>){
  const root=document.getElementById('handLayer')!
  const {motion,play}=match
  const notice=document.getElementById('notice')!
  let left=0
  function message(text:string){
    notice.textContent=text
    notice.hidden=!text
    left=text?1400:0
  }
  function local(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  const surfaces=new Map(art.cards.map(c=>[c.instance.id,c.views]))
  let board:Board
  let spell:number|undefined
  let floating:number|undefined
  let dirty=true
  function refresh(){dirty=true;wake()}
  function release(e?:PointerEvent){
    if(spell!==undefined){
      const target=e?aim.enemyAt(local(e)):undefined
      if(target!==undefined&&match.cast(spell,target))update()
      else motion.returnToSlot(spell)
      spell=undefined
      aim.clear()
    }
    if(play.drag){
      if(e&&match.drop(local(e),board))update()
      else play.cancel()
    }
    if(floating!==undefined)motion.returnToSlot(floating)
    floating=undefined
    refresh()
  }
  const cancel=handInput(canvas,motion,()=>board.hand.field,{
    togglePreview:true,
    select(id){
      if(match.hand.spell(id)==='fireball'){
        const audio=unlockImpact()
        if(audio)void fireAudio.connect(audio.ctx,audio.mix,import.meta.env.BASE_URL)
      }
      message('');refresh()
    },
    aim(id,e){
      const reason=match.reason(id)
      if(!reason){
        if(match.hand.spell(id)==='fireball'){
          spell=id
          const slot=motion.views.get(id)!.to
          const origin={x:slot.x,y:board.hand.field+slot.height*.24}
          motion.dragTo(id,origin.x,origin.y)
          aim.pointSpell(origin,local(e))
          refresh()
          return true
        }
        const ok=match.aim(id,local(e),e.pointerType!=='mouse',board)
        refresh()
        return ok
      }
      message(reason)
      const slot=motion.views.get(id)?.to
      if(!slot)return false
      const rect=canvas.getBoundingClientRect()
      const x=fit(e.clientX-rect.left,slot.width/2,board.w-slot.width/2)
      const y=fit(e.clientY-rect.top-(e.pointerType==='mouse'?0:slot.height*.68),slot.height/2,board.h-slot.height/2)
      floating=id
      motion.dragTo(id,x,y)
      refresh()
      return true
    },
    end:release
  },refresh)
  function reset(){cancel();refresh()}
  window.addEventListener('keydown',e=>{if(e.key==='Escape')reset()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
  for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(event,()=>{if(motion.holding||motion.previews.size||motion.active)refresh() },true)
  }
  function layout(b:Board){
    reset()
    board=b
    message('')
    const cards=match.hand.cards
    motion.place(cards,b.hand,b.cards,!!(play.arrival||match.shot)&&motion.views.size===cards.length)
    root.replaceChildren(...cards.flatMap(c=>surfaces.get(c.id)!))
    for(const [,full] of surfaces.values())full.hidden=true
  }
  function paint(dt:number){
    if(left>0&&(left-=dt)<=0)notice.hidden=true
    if(!dirty&&!motion.active&&!play.active&&!canvas.classList.contains('carrying'))return left>0
    canvas.classList.toggle('carrying',!!play.floating)
    dirty=false
    motion.advance(dt)
    canvas.style.cursor=floating!==undefined||play.drag?'grabbing':motion.hovered!==undefined?'grab':''
    for(const [layer,full] of [[motion.views,false],[motion.previews,true]] as const){
      for(const [id,{pose,to}] of layer){
        const surface=surfaces.get(id)![full?1:0]
        const drag=!full&&(floating===id||spell===id)
        const {x,y,width,height,alpha}=pose
        surface.hidden=!full&&id===play.floating?.id
        surface.className=full?'preview':drag?'drag':motion.hovered===id?'hover':!match.reason(id)?'playable':''
        const style=surface.style
        style.zIndex=String(full?4+to.alpha:drag?3:1)
        style.opacity=String(alpha)
        style.width=(full?width:width*1.07)+'px'
        style.height=(full?height:height*1.12)+'px'
        style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
      }
    }
    for(const [id,[,full]] of surfaces)if(!motion.previews.has(id))full.hidden=true
    return motion.active||left>0
  }
  return {layout,paint}
}
