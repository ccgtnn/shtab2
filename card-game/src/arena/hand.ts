import {raisedY} from '../animation/handShelf.ts'
import {materialFrame} from '../animation/materialFrame.ts'
import {materialPaint,sparks} from './materialPaint.ts'
import {DrawFlights,drawFrame} from '../animation/drawFlights.ts'
import {deckPoint} from './heroHud.ts'
import {rivalCards} from './heroHud.ts'
import {landingSound} from '../animation/landing.ts'
import {summonPlan} from '../animation/cardSummon.ts'
import {fireAudio,unlockImpact,unlock} from '../audio.ts'
import {spellCommand} from './recipe.ts'
import {spellDamage} from './spells.ts'
import {spellTarget} from './targets.ts'
import type {targeting} from './targeting.ts'
import type {Match} from './match.ts'
import {handInput} from '../handInput.ts'
import type {Card,CardInstance} from '../domain/cards.ts'
import type {Art} from './assets.ts'
import {fit,type Board} from './layout.ts'
import {handFocus} from './handFocus.ts'

export function arenaHand(canvas:HTMLCanvasElement,art:Art,wake:()=>void,match:Match,update:()=>void,aim:ReturnType<typeof targeting>,prepareSummon:()=>Promise<void>,amber:(item:CardInstance)=>boolean){
  const root=document.getElementById('handLayer')!
  const {motion,play}=match
  const focus=handFocus(root,motion,match)
  const notice=document.getElementById('notice')!
  let left=0
  function message(text:string){
    notice.classList.remove('spellValue')
    notice.style.removeProperty('left')
    notice.style.removeProperty('top')
    notice.textContent=text
    notice.hidden=!text
    left=text?1400:0
  }
  function local(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  const surfaces=new Map<number,Art['cards'][number]>()
  const draws=new DrawFlights()
  let board:Board
  let spell:number|undefined
  let floating:number|undefined
  let dirty=true,wasBlocked=false,lastBonus=0,lastDiscount=-1
  function refresh(){dirty=true;wake()}
  function release(e?:PointerEvent){
    if(spell!==undefined){
      const target=e?aim.targetAt(local(e)):undefined
      const weapon=surfaces.get(spell)?.instance.card.kind==='weapon'
      if(target!==undefined&&(weapon?match.equip(spell):match.cast(spell,target)))update()
      else motion.returnToSlot(spell)
      message('')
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
  function carry(id:number,e:PointerEvent){
    const slot=motion.views.get(id)?.to
    if(!slot)return false
    const p=local(e)
    const x=fit(p.x,slot.width/2,board.w-slot.width/2)
    const y=fit(p.y-slot.height*(e.pointerType==='mouse'?.12:.68),slot.height/2,board.h-slot.height/2)
    play.reclaim(id)
    floating=id
    motion.dragTo(id,x,y)
    refresh()
    return true
  }
  const cancel=handInput(canvas,motion,()=>board.hand.field,{
    carry,
    select(id){
      const entry=motion.views.get(id)
      if(entry)draws.cancel(entry.card)
      const kind=match.hand.spell(id)
      const card=surfaces.get(id)?.instance.card
      const creature=match.hand.creature(id)
      const summon=creature?.profile?.summon
      if(creature&&(landingSound(creature)!==undefined||summonPlan(summon).sound!=='off'))void prepareSummon()
      if(creature?.battlecry||card?.recipe?.effects.some(e=>e.steps.some(s=>'action' in s&&(s.action==='destroy'||s.action==='freezeGroup'))))unlockImpact()
      if(creature?.recipe?.effects.some(e=>e.when==='enter'&&e.steps.some(s=>'if' in s||s.action==='damage')))void unlock()
      if(kind&&kind!=='fireball'&&kind!=='meteor')void unlock()
      if(kind==='fireball'||kind==='meteor'){
        const audio=unlockImpact()
        if(audio)void fireAudio.connect(audio.ctx,audio.mix,import.meta.env.BASE_URL)
      }
      message('');refresh()
    },
    aim(id,e){
      const reason=match.reason(id)
      if(!reason){
        const kind=match.hand.spell(id)
        const weapon=surfaces.get(id)?.instance.card.kind==='weapon'
        if(kind||weapon){
          floating=undefined
          spell=id
          const slot=motion.views.get(id)!.to
          const origin={x:slot.x,y:board.hand.field+slot.height*.24}
          motion.dragTo(id,origin.x,origin.y)
          const card=surfaces.get(id)?.instance.card
          if(!kind){
            aim.pointSpell(origin,local(e),'free')
            message('Отпусти на поле, чтобы вооружить героя')
            refresh()
            return true
          }
          aim.pointSpell(origin,local(e),spellTarget(kind,card?.recipe),card?.recipe)
          const bonus=match.spellBonus(kind,aim.target)
          const cmd=card?.recipe&&aim.target!==undefined?spellCommand(match,card.recipe,aim.target):undefined
          if(card?.recipe)message(spellTarget(kind,card.recipe)==='free'?'Разыграй на поле без выбора цели':'')
          if(cmd?.action==='damage'&&(cmd.previous||match.spellPower)||!card?.recipe&&match.spellPower){
            const base=cmd?.action==='damage'?cmd.amount:card?.kind==='spell'?card.damage:undefined
            message('Урон '+spellDamage(kind,bonus,base))
            notice.classList.add('spellValue')
            left=0
          }
          refresh()
          return true
        }
        const ok=match.aim(id,local(e),e.pointerType!=='mouse',board)
        refresh()
        return ok
      }
      message(reason)
      return carry(id,e)
    },
    end:release
  },refresh)
  function reset(){cancel();refresh()}
  window.addEventListener('keydown',e=>{if(e.key==='Escape')reset()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
  for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(event,()=>{if(motion.holding||motion.previews.size||motion.active)refresh() },true)
  }
  const slots=new Map<number,Board['cards'][number]>()
  const playable=new Set<number>()
  let lastMana=-1
  const conditional=new Map<Card,number>()
  let previous:Match['hand']|undefined
  let concealed=false
  function layout(b:Board,hide=false){
    focus.clear()
    concealed=hide
    reset()
    board=b
    message('')
    const cards=match.visibleHand
    const same=previous===match.hand
    draws.layout(hide?[]:cards,!!match.duel||same)
    previous=match.hand
    slots.clear()
    const boxes=hide?rivalCards(b,cards.length).map(p=>({...p,height:p.width*1.4})):b.cards.map((slot,i)=>{
      const id=cards[i].id
      slots.set(id,slot)
      const old=same?motion.views.get(id):undefined
      // Keep the current height across a HUD refresh, then animate changed availability.
      const y=old?.to.x===slot.x&&old.to.width===slot.width&&old.pose.y>=raisedY(slot)&&old.pose.y<=slot.y
        ?old.pose.y:match.reason(id)?slot.y:raisedY(slot)
      return {...slot,y}
    })
    motion.place(cards,b.hand,boxes,same&&(draws.active||!!(play.arrival||match.casting)&&motion.views.size===cards.length))
    for(const card of surfaces.values())card.release()
    surfaces.clear()
    conditional.clear()
    if(concealed){
      // Summon animations need the shared face, but no private hand canvases enter the DOM.
      for(const item of cards)art.handSurface(item)
      root.replaceChildren()
      return
    }
    const firstPrice=match.arena.row(0).some(id=>{
      const r=match.arena.card(id)?.recipe
      return r?.version===3&&r.firstPrice
    })
    for(const item of cards){
      surfaces.set(item.id,art.handSurface(item))
      if(firstPrice||item.card.kind==='spell'||item.card.recipe?.effects[0]?.price)conditional.set(item.card,match.hand.cost(item.card))
    }
    root.replaceChildren(...cards.map(c=>surfaces.get(c.id)!.pricedMini(match.hand.cost(c.card))))
  }
  function paint(dt:number,c:CanvasRenderingContext2D){
    if(concealed){dirty=false;motion.advance(dt);return motion.active}
    if(left>0&&(left-=dt)<=0)notice.hidden=true
    const bonus=motion.previews.size?match.spellPower:0
    if(lastDiscount!==match.arena.spellDiscount){dirty=true;lastDiscount=match.arena.spellDiscount}
    if(bonus!==lastBonus){dirty=true;lastBonus=bonus}
    for(const [card,prior] of conditional){
      const cost=match.hand.cost(card)
      if(cost!==prior){dirty=true;conditional.set(card,cost)}
    }
    if(lastMana!==match.hand.mana){lastMana=match.hand.mana;dirty=true}
    const blocked=match.locked||play.active||match.enemyTurn
    if(blocked!==wasBlocked){dirty=true;wasBlocked=blocked}
    if(!dirty&&!draws.active&&!motion.active&&!play.active&&!canvas.classList.contains('carrying'))return left>0
    canvas.classList.toggle('carrying',!!play.floating)
    dirty=false
    playable.clear()
    for(const [id,slot] of slots){
      if(!match.reason(id))playable.add(id)
      if(id===floating||id===spell||id===play.floating?.id)continue
      motion.moveSlot(id,playable.has(id)?raisedY(slot):slot.y)
    }
    motion.advance(dt)
    focus.paint()
    const origin=draws.active?deckPoint(board,board.sides[1]):undefined
    if(origin){
      for(const v of motion.views.values()){
        const age=draws.age(v.card)
        if(age===undefined)continue
        if(match.hand.fromDeck(v.card))v.pose=drawFrame(origin,v.to,age+dt)??v.to
        else{
          const frame=materialFrame(v.to,age+dt)
          v.pose=frame??v.to
          if(frame)sparks(c,frame,amber(v.card))
        }
      }
      draws.advance(dt)
    }
    if(floating!==undefined&&motion.inspected!==undefined){
      motion.returnToSlot(floating)
      floating=undefined
    }
    canvas.style.cursor=floating!==undefined||play.drag?'grabbing':motion.hovered!==undefined?'grab':''
    for(const [layer,full] of [[motion.views,false],[motion.previews,true]] as const){
      for(const [id,{pose,to,card:item}] of layer){
        const card=surfaces.get(id)!
        const cost=match.hand.cost(card.instance.card)
        const surface=full?card.preview(bonus,cost):card.pricedMini(cost)
        if(full&&!surface.isConnected)root.append(surface)
        const drag=!full&&(floating===id||spell===id)
        const flying=!full&&'angle' in pose&&'tilt' in pose
        const {x,y,width,height,alpha}=pose
        if(!full&&spell===id&&!notice.hidden){
          notice.style.left=x+'px'
          notice.style.top=(y+height*.29)+'px'
        }
        surface.hidden=!full&&id===play.floating?.id
        surface.className=full?'preview':flying?'drawing':drag?'drag':motion.inspected===id?'selected':
          motion.hovered===id?'hover':playable.has(id)?'playable':'resting'
        const style=surface.style
        if(!full){
          const age=draws.age(item)
          if(age!==undefined&&!flying)materialPaint(style,materialFrame(to,age),amber(item))
          else if(style.maskImage)materialPaint(style)
        }
        style.zIndex=String(full?4+to.alpha:drag?3:flying?2:1)
        style.opacity=String(alpha)
        style.width=(full?width:width*1.07)+'px'
        style.height=(full?height:height*1.12)+'px'
        style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'+
          (flying?' perspective(650px) rotateY('+pose.tilt+'deg) rotate('+pose.angle+'rad)':'')
      }
    }
    for(const [id,card] of surfaces)if(!motion.previews.has(id)&&play.floating?.id!==id)card.release()
    return draws.active||motion.active||left>0
  }
  return {layout,paint,get dirty(){return dirty}}
}
