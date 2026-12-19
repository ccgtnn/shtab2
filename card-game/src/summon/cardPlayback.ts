import {fireAudio,mixer,unlockImpact} from '../audio.ts'
import {cues,summonPlan} from '../animation/cardSummon.ts'
import {progress,type Arrival} from '../animation/summon.ts'
import {lightTexture} from '../scene/lightTexture.ts'
import {SummonAudio} from './audio.ts'
import type {Art,Effects} from './art.ts'
import {chipArrival} from './chipArrival.ts'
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
    const plan={...summonPlan(a.unit.card.profile?.summon),variant:a.variant,duration:a.duration}
    if(plan.sound==='off')return
    for(const event of cues(plan,a.elapsed,a.elapsed+dt))audio.cue(event,{...a,variant:plan.sound})
  }
  function draw(c:CanvasRenderingContext2D,a:Arrival,art:Art,unit?:()=>void){
    const {x,y}=a.unit.pose
    c.save()
    c.translate(x,y)
    if(a.variant==='G')chipArrival({c,a,t:progress(a),art},unit)
    else animations[a.variant]({c,a,t:progress(a),art,get fx(){return effects()},strength:1})
    c.restore()
  }
  return {prepare,sound,draw,stop:()=>audio.stop()}
}
