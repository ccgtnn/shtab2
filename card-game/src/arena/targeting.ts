import type {Match} from './match.ts'
import type {Board} from './layout.ts'
import {arrow,defaults,type Point} from '../scene/aim.ts'
import {unlockImpact} from '../audio.ts'

export function targeting(canvas:HTMLCanvasElement,match:Match,wake:()=>void){
  let b:Board
  let source:number|undefined,target:number|undefined,cursor:Point|undefined
  let spell:Point|undefined
  let press:{id:number,start:Point,drag:boolean,previous?:number}|undefined
  const {arena,field}=match
  function local(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  function hit(p:Point,enemy:boolean){
    const ids=enemy?[...match.ids(1),arena.enemyHero]:match.ids(0)
    return ids.find(id=>{
      const a=field.points[id]
      return Math.hypot(a.x-p.x,a.y-p.y)<=a.r
    })
  }
  function clear(){
    source=target=cursor=press=spell=undefined
    wake()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||press||match.motion.pinned)return
    const start=local(e)
    if(start.y>=b.hand.field){clear();return}
    const previous=source,id=hit(start,false)
    if(id!==undefined&&match.canAttack(id)){
      source=id
      unlockImpact()
    }else if(previous===undefined||hit(start,true)===undefined){clear();return}
    press={id:e.pointerId,start,drag:false,previous}
    canvas.setPointerCapture(e.pointerId)
    target=hit(start,true)
    cursor=undefined
    wake()
  })
  canvas.addEventListener('pointermove',e=>{
    if(spell||source===undefined||!e.isPrimary)return
    const p=local(e)
    if(press&&Math.hypot(p.x-press.start.x,p.y-press.start.y)>7)press.drag=true
    cursor=p
    target=hit(p,true)
    wake()
  })
  canvas.addEventListener('pointerup',e=>{
    if(press?.id!==e.pointerId||source===undefined)return
    const p=local(e),to=hit(p,true)
    if(to!==undefined)match.attack(source,to)
    else if(!press.drag&&hit(p,false)===source&&press.previous!==source){
      press=undefined
      wake()
      return
    }
    clear()
  })
  canvas.addEventListener('lostpointercapture',e=>{if(press?.id===e.pointerId)clear()})
  canvas.addEventListener('pointercancel',clear)
  window.addEventListener('blur',clear)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')clear()})
  function draw(c:CanvasRenderingContext2D){
    if(source===undefined)return
    const end=target!==undefined?field.points[target]:cursor
    if(!end)return
    const line=arrow(spell?{...spell,r:12}:field.points[source],end,defaults,b.w,b.h)
    if(!line)return
    c.save()
    c.shadowBlur=8;c.shadowColor='#ff4732';c.lineCap='round'
    c.beginPath()
    for(let i=0;i<=20;i++){
      const p=line.at(line.shaft*i/20)
      c.lineTo(p.x,p.y)
    }
    c.strokeStyle='#671627';c.lineWidth=b.phone?6:9;c.stroke()
    c.strokeStyle='#ff8055';c.lineWidth=b.phone?3:5;c.stroke()
    c.beginPath()
    for(const p of [line.tip,line.left,line.base,line.right])c.lineTo(p.x,p.y)
    c.fillStyle='#ff573f';c.fill()
    c.restore()
  }
  function pointSpell(origin:Point,p:Point){
    spell=origin
    source=arena.ownHero
    target=hit(p,true)
    cursor=p
    wake()
  }
  return {pointSpell,clear,enemyAt:(p:Point)=>hit(p,true),layout(next:Board){b=next;clear()},draw,
    get selected(){return source},get target(){return target}}
}
