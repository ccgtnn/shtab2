import {heroChanges} from '../animation/heroChanges.ts'
import {duelPlayback} from './duelPlayback.ts'
import type {Pose} from '../animation/heroMatch.ts'
import {unlockImpact} from '../audio.ts'
import {MatchSound} from '../heroes/matchSound.ts'
import bank from '../heroes/match.mp3'
import crestUrl from '../heroes/divine.webp?inline'
import {cutFrame,type Fragments} from '../scene/matchDeath.ts'
import {paintMoment} from '../scene/matchEffects.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'

export function duelEffects(match:Match,settings:Art['style']['hero'],paused:()=>boolean){
  const sound=new MatchSound(bank)
  const crest=new Image()
  crest.src=crestUrl
  const pieces=new WeakMap<HTMLCanvasElement,Fragments>()
  function hero(c:CanvasRenderingContext2D,image:HTMLCanvasElement,x:number,y:number,r:number,pose?:Pose){
    if(!pose||pose.effect==='idle'){
      c.drawImage(image,x-r*1.26,y-r*1.26,2.52*r,2.52*r)
      return
    }
    if(pose.effect==='gone')return
    const fragments=()=>{
      let parts=pieces.get(image)
      if(!parts){parts=cutFrame(image,settings.death==='B');pieces.set(image,parts)}
      return parts
    }
    c.save()
    c.translate(x,y)
    c.scale(r*1.26/224,r*1.26/224)
    paintMoment(c,{live:image,base:image,crest,fragments},pose,settings)
    c.restore()
  }
  function connect(){
    sound.connect(unlockImpact())
    sound.setVolume(settings.matchVolume)
    void sound.prepare()?.catch(()=>{})
  }
  return {changes:heroChanges(),...duelPlayback(match,settings,sound,paused),hero,connect}
}
