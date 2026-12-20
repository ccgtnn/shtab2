import {healthColor} from '../scene/statLayout.ts'
import {cloak,criticalHealth} from '../scene/states/cloak.ts'
import {reactionLight,reactionBadges,recoil} from '../scene/reaction.ts'
import type {Frame,Preview} from '../animation/reaction.ts'
import {paintChange} from '../scene/heroChange.ts'
import type {ChangeFrame} from '../animation/heroChange.ts'
import {stateLayer} from '../scene/states/index.ts'
import {finish,highlights} from './materials.ts'
import {sphere} from './spheres.ts'
import {markers,frameRadius} from './markers.ts'
import {badgeOffset,layoutDefaults} from '../scene/layout.ts'
import {arenaDisc,arenaPortrait,paintFace} from '../scene/tokenCanvas.ts'
import {gold,metal,paintStats,steel} from '../scene/statPaint.ts'
import type {Settings} from './settings.ts'

type MiniProgress=readonly {progress:number,required:number}[]
type Context=CanvasRenderingContext2D
const styles={
  B:{width:6,edge:.085,rim:steel},
  C:{width:20,edge:.17,rim:gold},
  D:{width:15,edge:.13,rim:['#58647b','#182134','#090d15','#394052','#101320']},
}

function jewel(c:Context,x:number,y:number,r:number,color:string){
  c.save()
  c.translate(x,y)
  c.beginPath()
  c.moveTo(0,-r*1.4)
  c.lineTo(r,0)
  c.lineTo(0,r*1.4)
  c.lineTo(-r,0)
  c.closePath()
  c.fillStyle=color
  c.fill()
  c.strokeStyle=metal(c,r,gold)
  c.lineWidth=3
  c.stroke()
  c.beginPath()
  c.moveTo(0,-r)
  c.lineTo(0,0)
  c.lineTo(-r*.7,0)
  c.fillStyle='#fff9'
  c.fill()
  c.restore()
}

// Draw on demand in the same coordinate system as the 320px Pixi texture.
export function drawHero(c:Context,image:HTMLImageElement|HTMLCanvasElement,s:Settings,foreground?:Context,demo?:Preview,bare=false,withMarkers=true,miniProgress?:MiniProgress){
  c.save()
  c.translate(-160,-160)
  if(s.variant==='A'){
    arenaPortrait(c,image,s.ally)
    if(bare){c.restore();return []}
    if(foreground){
      c.restore()
      c=foreground
      c.save()
      c.translate(-160,-160)
    }
    const slots=withMarkers?markers(s):[]
    if(slots.length){
      c.save()
      c.translate(160,160)
      paintMarkers(c,s,slots,miniProgress)
      c.restore()
    }
    if(demo){
      c.save()
      c.translate(160,160)
      paintStats(c,s,steel,.085,false)
      c.restore()
    }
    const k=layoutDefaults.health/100
    const {x,y}=badgeOffset(k)
    c.translate(160+x,160+y)
    c.scale(k,k)
    c.translate(-56,-56)
    arenaDisc(c,s.hp,'#a8263b',94,healthColor(s.hp,s.baseHP))
    c.restore()
    return slots
  }
  paintFace(c,image)
  c.translate(160,152)
  // Reserve the widest badge layout for the full effect, including shield break.
  const slots=markers(demo?{...s,armor:Math.max(demo.before.armor,demo.after.armor),
    attack:Math.max(demo.before.attack,demo.after.attack)}:s)
  const style=styles[s.variant]
  const width=style.width*s.frame/100
  const side=s.ally?'#72fbe0':'#ff9163'
  const ring=(r:number,line:number,ink:string|CanvasGradient,start=0,end=Math.PI*2)=>{
    c.beginPath()
    c.arc(0,0,r,start,end)
    c.strokeStyle=ink
    c.lineWidth=line
    c.stroke()
  }
  const outer=frameRadius+width/2
  c.shadowBlur=s.glow*.32
  c.shadowColor=side
  const material=s.variant==='C'?s.material:'C'
  ring(frameRadius,width+4,material==='C1'?'#12253b55':'#090d17')
  c.shadowBlur=0
  if(material==='C')ring(frameRadius,width,metal(c,146,style.rim))
  else finish(c,material,width,image)
  ring(frameRadius-width/2,3,side)
  if(s.variant==='C'&&material==='C')ring(frameRadius,width*.46,metal(c,140,steel))
  if(foreground){
    c.restore()
    c=foreground
    c.save()
    c.translate(0,-8)
  }
  if(s.variant==='C'){
    for(let i=0;i<12;i++){
      c.save()
      c.rotate(i*Math.PI/6)
      ring(outer+2,4,metal(c,150,gold),-1.73,-1.41)
      jewel(c,0,-137,i%3?4:11,i%3?'#542f19':side)
      c.restore()
    }
  }
  if(s.variant==='D'){
    ring(outer,3,metal(c,150,gold))
    ring(frameRadius-width*.27,1.5,'#d39343')
    for(const sign of [-1,1]){
      c.save()
      c.scale(sign,1)
      for(const offset of [0,7]){
        ring(outer+10+offset,offset?1:2,'#f8c467',-1.44+offset*.04,.42-offset*.05)
      }
      for(let i=0;i<7;i++)ring(frameRadius,4,'#ffd886',-.97+i*.12,-.945+i*.12)
      if(!slots.some(m=>m.x*sign>0)){
        c.rotate(.66)
        jewel(c,0,-outer-10,7,'#ff9315')
      }
      c.restore()
    }
    if(!slots.length){
      c.shadowColor='#ff9814'
      c.shadowBlur=s.glow*.22
      jewel(c,0,-outer-4,15,'#ff9411')
      c.shadowBlur=0
    }
  }
  if(bare){c.restore();return []}
  c.translate(0,8)
  if(withMarkers)paintMarkers(c,s,slots,miniProgress)
  paintStats(c,s,s.variant==='B'?steel:gold,style.edge)
  c.restore()
  return slots
}

export function paintMarkers(c:Context,s:Settings,slots:ReturnType<typeof markers>,miniProgress?:MiniProgress){
  let mini=0
  for(const {kind,x,y,r:radius,faction} of slots){
    if(kind==='secret'){
      c.drawImage(sphere(s.sphere,faction),x-radius,y-radius,radius*2,radius*2)
      continue
    }
    const quest=kind==='quest'
    const goal=quest?s:miniProgress?.[mini++]
    const r=quest?36:26
    c.save()
    c.translate(x,y)
    c.scale(radius/r,radius/r)
    const rim=metal(c,r,gold)
    const arc=(radius:number,fraction=1)=>{
      c.beginPath()
      c.arc(0,0,radius,-Math.PI/2,Math.PI*(2*fraction-.5))
    }
    arc(r-1)
    c.fillStyle=rim
    c.fill()
    c.strokeStyle='#101222'
    c.lineWidth=2
    c.stroke()
    arc(r-4)
    c.fillStyle=metal(c,r,quest?['#914618','#471e12','#241024']:
      ['#168c89','#105255','#092333'])
    c.fill()
    if(quest){
      c.lineWidth=s.ring
      c.strokeStyle='#21162b'
      arc(r-8)
      c.stroke()
      if(s.progress){
        arc(r-8,s.progress/s.required)
        c.strokeStyle=s.progress===s.required?'#75ffcf':'#ffcd54'
        c.stroke()
      }
      for(const sign of [-1,1])jewel(c,sign*(r-4),0,4,'#ffad21')
    }else{
      c.save()
      c.setLineDash([5,4])
      c.strokeStyle='#b3dfff'
      c.lineWidth=2
      arc(r-7)
      c.stroke()
      c.restore()
      if(goal?.progress){
        arc(r-7,goal.progress/goal.required)
        c.lineWidth=4
        c.strokeStyle=goal.progress===goal.required?'#75ffcf':'#ffcd54'
        c.stroke()
      }
    }
    c.font=quest?'bold 46px Georgia, serif':'bold 36px Georgia, serif'
    c.textAlign='center'
    c.fillStyle=quest?'#fff4bf':'#f3faff'
    c.fillText(goal&&goal.progress===goal.required?'✓':'!',0,quest?16:12)
    c.restore()
  }
}

export function cropHero(result:HTMLCanvasElement,image:HTMLImageElement|HTMLCanvasElement,r:number){
  const c=result.getContext('2d')!
  const zoom=result.width/(2*r)
  c.setTransform(zoom,0,0,zoom,result.width/2-160*zoom,result.height/2-152*zoom)
  paintFace(c,image)
}
export function portraitRadius(s:Settings){
  return frameRadius-(s.variant==='A'?4.5:styles[s.variant].width*s.frame/200+1.5)
}
export function changeShake(c:Context,frame:ChangeFrame<unknown>,s:Settings){
  const shake=s.shake*.095*frame.energy**3
  c.translate(shake*Math.sin(frame.t*106),shake*Math.cos(frame.t*83))
}

type Combat={plan?:Preview,level:(now:number)=>number,frame:()=>Frame|undefined}
type Transfer={other:HTMLImageElement,frame:()=>ChangeFrame<Settings['face']>|undefined}
// Each surface reuses its layers across both directions and all automatic repeats.
export function heroSurface(canvas:HTMLCanvasElement){
  const target=canvas.getContext('2d')!
  function layer(){
    const buffer=document.createElement('canvas')
    buffer.width=buffer.height=canvas.width
    return buffer.getContext('2d')!
  }
  let back:Context|undefined,front:Context|undefined,alternate:Context|undefined
  const crops=new Map<HTMLImageElement,HTMLCanvasElement>()
  function crop(image:HTMLImageElement,r:number){
    let result=crops.get(image)
    if(!result){
      result=document.createElement('canvas')
      result.width=result.height=544
      crops.set(image,result)
    }
    cropHero(result,image,r)
    return result
  }
  function clear(c:Context){
    c.setTransform(2,0,0,2,448,448)
    c.clearRect(-224,-224,448,448)
  }
  return (image:HTMLImageElement,s:Settings,states:ReturnType<typeof stateLayer>,transfer?:Transfer,combat?:Combat,withMarkers=true)=>{
    const material=s.material
    const moving=s.variant==='C'&&material!=='C'&&s.animate&&s.intensity>0
    if(!moving&&!states&&!transfer&&!combat&&withMarkers){
      clear(target)
      return {slots:drawHero(target,image,s)}
    }
    const base=back??=layer()
    const overlay=front??=layer()
    clear(base)
    clear(overlay)
    const width=styles.C.width*s.frame/100
    const radius=portraitRadius(s)
    if(transfer){
      alternate??=layer()
      clear(alternate)
      drawHero(alternate,transfer.other,s,overlay,combat?.plan)
      clear(overlay)
      crop(image,radius)
      crop(transfer.other,radius)
    }
    if(combat&&!transfer)crop(image,radius)
    let lastStats=combat?.plan?.before
    const slots=drawHero(base,image,{...s,...lastStats},overlay,combat?.plan,false,withMarkers)
    return {slots,paint(time:number,seconds:number){
      clear(target)
      const reaction=combat?.frame()
      if(reaction&&lastStats!==reaction.stats){
        lastStats=reaction.stats
        clear(base)
        clear(overlay)
        drawHero(base,image,{...s,...lastStats},overlay,reaction)
      }
      const frame=transfer?.frame()
      const changed=frame&&frame.face!==s.face
      target.save()
      if(reaction)recoil(target,reaction,radius,s.reactionShake)
      if(frame?.energy)changeShake(target,frame,s)
      target.drawImage(changed?alternate!.canvas:base.canvas,-224,-224,448,448)
      if(frame&&transfer){
        const portrait=crops.get(changed?transfer.other:image)!
        paintChange(target,portrait,0,-8,radius,frame,s)
      }
      const opacity=combat?.level(seconds)??0
      if(opacity)cloak(target,crops.get(changed?transfer!.other:image)!,0,-8,radius,s,opacity,seconds)
      const warning=s.critical&&s.criticalPower>0&&(reaction?.stats.hp??s.hp)<=s.criticalAt
      if(warning)criticalHealth(target,0,-8,radius,s.criticalPower,seconds)
      if(reaction)reactionLight(target,reaction,0,-8,radius,s.reactionPower)
      if(moving)highlights(target,material,width,time,s.intensity)
      const running=states?.(target,0,-8,frameRadius,seconds)
      target.drawImage(overlay.canvas,-224,-224,448,448)
      if(reaction&&reaction.running)reactionBadges(target,reaction,{...s,...reaction.stats},s.reactionPower,
        s.variant==='A'?badgeOffset(layoutDefaults.health/100):undefined)
      target.restore()
      return warning||opacity>0||s.cloak||!!reaction?.running||moving||!!running||!!frame?.running
    }}
  }
}
