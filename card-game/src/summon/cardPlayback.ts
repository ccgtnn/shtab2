import {legendFrame} from '../animation/legendEntrance.ts'
import {entrance} from './legends/index.ts'
import {riftFrame} from '../animation/malzar.ts'
import {abyss} from './malzar.ts'
import {solarFrame} from '../animation/solarius.ts'
import {sunrise,solarImpact} from './solarius.ts'
import {fireAudio,mixer,unlockImpact} from '../audio.ts'
import {cues,summonPlan} from '../animation/cardSummon.ts'
import {weightedArrival} from './landing.ts'
import {landingFrame,landingSound} from '../animation/landing.ts'
import {progress,contactTime,type Arrival} from '../animation/summon.ts'
import {lightTexture} from '../scene/lightTexture.ts'
import {SummonAudio} from './audio.ts'
import type {Art,Effects} from './art.ts'
import {animations} from './scene.ts'

type Pictures=Record<'fire'|'burst'|'trail'|'orb'|'flash'|'ring'|'streak',HTMLImageElement>
export function playback(images:Pictures){
  const audio=new SummonAudio(name=>fireAudio.sample(name)??mixer.sample(name))
  let textures:Effects|undefined
  function effects(){
    return textures??={core:lightTexture(images.fire),burst:lightTexture(images.burst),
      trail:lightTexture(images.trail,true),orb:lightTexture(images.orb),flash:lightTexture(images.flash),
      ring:lightTexture(images.ring),streak:lightTexture(images.streak)}
  }
  async function prepare(){
    const channel=unlockImpact()
    if(!channel)return
    const {ctx,mix}=channel
    audio.attach(ctx,mix)
    await Promise.all([fireAudio.connect(ctx,mix,import.meta.env.BASE_URL),mixer.connect(ctx,mix,import.meta.env.BASE_URL)])
  }
  function sound(a:Arrival,dt:number){
    const mass=landingSound(a.unit.card)
    if(mass!==undefined){
      const hit=contactTime(a)
      if(a.elapsed<hit&&a.elapsed+dt>=hit)audio.land(mass)
      return
    }
    const plan=summonPlan(a.unit.card.profile?.summon)
    if(plan.sound==='off')return
    for(const event of cues(plan,a.elapsed,a.elapsed+dt))audio.cue(event,{...a,variant:plan.sound})
  }
  function draw(c:CanvasRenderingContext2D,a:Arrival,art:Art,disc?:()=>void){
    const {x,y}=a.unit.pose
    c.save()
    c.translate(x,y)
    const t=progress(a),solar=solarFrame(a.unit.card,t)
    const rift=riftFrame(a.unit.card,t)
    const legend=legendFrame(a.unit.card,t)
    if(legend)entrance(c,legend,a.unit.pose.r)
    if(rift)abyss(c,rift,a.unit.pose.r)
    if(solar)sunrise(c,solar,a.unit.pose.r)
    const landing=landingFrame(a.unit.card,t)
    if(landing)weightedArrival({c,a,t,art,strength:0},landing,disc)
    else animations[a.variant]({c,a,t,art,get fx(){return effects()},strength:1})
    if(solar)solarImpact(c,solar,a.unit.pose.r,t)
    c.restore()
  }
  return {prepare,sound,draw,stop:()=>audio.stop()}
}
