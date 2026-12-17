import type {Creature} from '../domain/cards.ts'
import {deathPlan,strikeSound,strikeWeight} from '../animation/cardCombat.ts'
import {timing} from '../animation/presets.ts'
import type {Hit} from '../animation/arena.ts'
import {motion} from '../animation/motion.ts'
import {play,playDeath} from '../audio.ts'
import {CanvasPen} from '../arena/arrowCanvas.ts'
import {drawContact,drawTrail} from '../scene/impactPaint.ts'
import {demise} from '../scene/creature/death.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {face} from '../summon/effects.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {unitLayer} from './cropping.ts'

export function combatPreview(c:CanvasRenderingContext2D,art:CardArt,card:Creature,event:'strikeFx'|'deathFx'){
  const layer=unitLayer(art,card,layerCache(),1)
  const {deathStyle,reactionPower}=art.style.unit
  if(event==='deathFx'){
    const {visual,sound}=deathPlan(card.profile?.deathFx,deathStyle)
    const paint=visual==='off'?undefined:demise(layer,visual,reactionPower)
    return (before:number,now:number)=>{
      c.save();c.translate(320,240);c.scale(.79,.79)
      if(now<240)layer(c,now/1000)
      else{
        if(before<240&&sound!=='off')playDeath(sound,false,500)
        paint?.(c,Math.min(1,(now-240)/500),now/1000,0)
      }
      c.restore()
      return now<740
    }
  }
  const a={x:128,y:300,r:80},b={x:514,y:174,r:80}
  const params=strikeWeight(card,1),times=timing(params)
  const hit:Hit={from:0,to:1,material:'flesh',params,times,counter:0,elapsed:0}
  const sound=strikeSound(hit,card),still=card.profile?.strikeFx?.visual==='off'
  const pen=new CanvasPen(c)
  return (before:number,now:number)=>{
    hit.elapsed=now
    if(sound!=='off'){
      if(before<params.windup&&now>=params.windup&&now<times.contact)play({params,material:sound},false)
      if(before<times.contact&&now>=times.contact)play({params,material:sound},true)
    }
    const m=motion(a,b,hit)
    const target=still?b:m.target
    c.save();c.translate(target.x,target.y);face(c,art.thumbnail('06'),b.r,'#be605d');c.restore()
    if(!still){
      c.save();c.globalCompositeOperation='lighter';drawTrail(pen,m,a,hit,a.r);c.restore()
    }
    const pose=still?{...a,angle:0,scale:1}:m.attacker
    const scale=a.r/173*pose.scale
    c.save();c.translate(pose.x,pose.y);c.rotate(pose.angle);c.scale(scale,scale);layer(c,now/1000);c.restore()
    if(!still){c.save();drawContact(pen,m,a,b,hit);c.restore()}
    return now<times.end
  }
}
