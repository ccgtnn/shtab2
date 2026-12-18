import {powerTarget} from './heroPower.ts'
import {spellCommand} from './recipe.ts'
import type {Recipe} from '../domain/effects/model.ts'
import {acceptsCry,cryChoice} from './battlecry.ts'
import type {Match} from './match.ts'
import type {Board} from './layout.ts'
import {combatRim} from './strike.ts'
import {accepts,spellEligible,type Target} from './targets.ts'
import {AimPath,marker,settings,rowBand,overRow,type Intent} from './aiming.ts'
import {drawGuide} from './guide.ts'
import type {Point} from '../scene/aim.ts'
import {unlockImpact} from '../audio.ts'

export function targeting(canvas:HTMLCanvasElement,match:Match,wake:()=>void,update:()=>void){
  let b:Board
  let source:number|undefined,target:number|undefined,cursor:Point|undefined
  let recipe:Recipe|undefined
  let spell:Point|undefined,power:Point|undefined
  let policy:Target='attack'
  let band:ReturnType<typeof rowBand>
  let intent:Intent='attack'
  const path=new AimPath()
  let press:{id:number,start:Point,drag:boolean,previous?:number}|undefined
  const {arena,field}=match
  function local(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  function allyAt(p:Point){
    const ids=[...match.ids(0),arena.ownHero]
    return ids.find(id=>{
      const a=field.points[id]
      return Math.hypot(a.x-p.x,a.y-p.y)<=a.r
    })
  }
  function available(id:number){
    if(power)return powerTarget(match,id)
    if(match.choosing)return acceptsCry(match,match.choosing.card,id)
    if(spell&&policy!=='row'&&policy!=='free'&&!spellEligible(match,id,recipe))return false
    if(recipe&&!match.states.canFreeze(id)&&spellCommand(match,recipe,id).action==='freeze')return false
    return source!==undefined&&(policy==='row'?!arena.hero(id)&&arena.canTarget(id):accepts(match,policy,id,spell?undefined:source))
  }
  function targetAt(p:Point){
    if(policy==='free')return p.y>0&&p.y<b.hand.field&&p.x>=0&&p.x<b.w?-1:undefined
    if(policy==='row')return overRow(band,field.points[arena.enemyHero],p)?-1:undefined
    const ids=policy==='character'?[...arena.row(0),...arena.row(1),arena.ownHero,arena.enemyHero]:
      policy==='creature'?[...arena.row(0),...arena.row(1)]:
      intent==='beneficial'?[...match.ids(0),arena.ownHero]:[...match.ids(1),arena.enemyHero]
    return ids.find(id=>{
      const a=field.points[id]
      return available(id)&&Math.hypot(a.x-p.x,a.y-p.y)<=a.r
    })
  }
  function clear(){
    power=undefined
    recipe=undefined
    policy='attack'
    intent='attack'
    path.reset()
    source=target=cursor=press=spell=undefined
    wake()
  }
  const cancel=document.getElementById('cancelCry')!
  function cancelChoice(){
    if(power){clear();return}
    if(match.cancelCry()){clear();update()}
  }
  cancel.onclick=cancelChoice
  canvas.addEventListener('contextmenu',e=>{if(match.play.preview||power)e.preventDefault()})
  function syncChoice(){
    const p=match.choosing
    if(power){
      cancel.hidden=false
      const ability=match.power!
      const prompt=(ability.kind==='heal'?'Лечение +':'Урон ')+ability.amount+' · Выбери цель · Отмена ×'
      if(cancel.textContent!==prompt)cancel.textContent=prompt
      return
    }
    if(cancel.hidden!==!p)cancel.hidden=!p
    if(!p||source===p.source)return
    const choice=cryChoice(p.card)
    if(!choice)return
    policy=choice.target
    source=p.source
    intent=choice.intent
    cancel.textContent=choice.prompt+'　·　Отмена ×'
  }
  function aimPower(origin:Point,e?:PointerEvent){
    clear()
    power=origin
    source=arena.ownHero
    policy='character'
    intent=match.power?.kind==='heal'?'beneficial':'harmful'
    if(e){
      press={id:e.pointerId,start:local(e),drag:false}
      canvas.setPointerCapture(e.pointerId)
    }
    syncChoice()
    wake()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(power){
      e.preventDefault()
      e.stopImmediatePropagation()
      if(e.button===2){clear();return}
      if(!e.isPrimary||e.button||press)return
      const start=local(e)
      press={id:e.pointerId,start,drag:false,previous:source}
      canvas.setPointerCapture(e.pointerId)
      return
    }
    if(match.play.preview){
      e.preventDefault()
      e.stopImmediatePropagation()
      if(e.button===2){cancelChoice();return}
      if(!match.choosing||!e.isPrimary||e.button||press)return
      syncChoice()
      const start=local(e)
      press={id:e.pointerId,start,drag:false}
      cursor=start
      target=targetAt(start)
      canvas.setPointerCapture(e.pointerId)
      wake()
      return
    }
    if(!e.isPrimary||e.button!==0||press||match.motion.pinned)return
    const start=local(e)
    if(start.y>=b.hand.field){clear();return}
    const previous=source,id=allyAt(start)
    if(id!==undefined&&match.canAttack(id)){
      path.reset()
      source=id
      unlockImpact()
    }else if(previous===undefined||targetAt(start)===undefined){clear();return}
    press={id:e.pointerId,start,drag:false,previous}
    canvas.setPointerCapture(e.pointerId)
    target=targetAt(start)
    cursor=target===undefined?undefined:start
    wake()
  })
  canvas.addEventListener('pointermove',e=>{
    if(spell||source===undefined||!e.isPrimary)return
    const p=local(e)
    if(press&&Math.hypot(p.x-press.start.x,p.y-press.start.y)>7)press.drag=true
    cursor=p
    target=targetAt(p)
    wake()
  })
  canvas.addEventListener('pointerup',e=>{
    if(press?.id!==e.pointerId||source===undefined)return
    const p=local(e),to=targetAt(p)
    if(power){
      if(to!==undefined&&(press.previous!==undefined||press.drag)&&match.usePower(to)){
        clear();update()
      }else if(press.drag||press.previous!==undefined)clear()
      else{press=undefined;cursor=target=undefined;wake()}
      return
    }
    if(match.choosing){
      if(to!==undefined&&match.chooseCry(to)){clear();update()}
      else{press=undefined;cursor=target=undefined;wake()}
      return
    }
    if(to!==undefined){
      // A flick or second tap can finish before the next paint.
      const line=path.sample(rim(source),p,rim(to),to,settings(b.settings,b.phone,'attack'),b.w,b.h,0)
      match.attack(source,to,line?.cubic??'straight')
    }
    else if(!press.drag&&allyAt(p)===source&&press.previous!==source){
      press=undefined
      wake()
      return
    }
    clear()
  })
  canvas.addEventListener('lostpointercapture',e=>{if(press?.id===e.pointerId)clear()})
  canvas.addEventListener('pointercancel',clear)
  window.addEventListener('blur',clear)
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){cancelChoice();clear()}})
  function draw(c:CanvasRenderingContext2D,time:number,dt:number){
    if(source===undefined)return
    const origin=power?{...power,r:12}:spell?{...spell,r:12}:rim(source)
    const area=policy==='row'
    if(policy==='free'){
      c.save()
      c.fillStyle=target===-1?'#ffcf771c':'#ffcf770a'
      c.fillRect(0,0,b.w,b.hand.field)
      c.restore()
    }
    if(area&&band){
      const {left,right,top,bottom}=band
      c.save()
      c.beginPath();c.roundRect(left,top,right-left,bottom-top,Math.min(20,(bottom-top)*.3))
      c.fillStyle=target===-1?'#ff224638':'#ff224611'
      c.fill()
      c.strokeStyle=target===-1?'#ffbd91':'#ff4259'
      c.lineWidth=target===-1?2.5:1.5
      if(target!==-1)c.setLineDash([7,5])
      c.stroke();c.restore()
    }
    drawGuide(c,b,path,intent,origin,cursor,target===undefined||target===-1||area?undefined:rim(target),target,time,dt)
  }
  function rim(id:number){
    return combatRim(field.points[id],arena.hero(id))
  }
  function pointSpell(origin:Point,p:Point,kind:Exclude<Target,'attack'>,effect?:Recipe){
    recipe=effect
    policy=kind
    const step=effect?.effects[0].steps[0]
    intent=kind==='beneficial'||step&&'action' in step&&step.action==='health'?'beneficial':'harmful'
    spell=origin
    source=arena.ownHero
    target=targetAt(p)
    cursor=p
    wake()
  }
  function state(id:number){
    if(intent==='attack'&&source===id)return 'chosen'
    if(available(id))return marker(intent)
  }
  return {aimPower,get aimingPower(){return !!power},syncChoice,pointSpell,clear,targetAt,available,state,layout(next:Board){b=next;band=rowBand(b.sides[0].row,b.w);clear()},draw,
    get selected(){return source},get target(){return target},get intent(){return intent}}
}
