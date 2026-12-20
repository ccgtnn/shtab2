import {MatchTrack,type Pose} from '../animation/heroMatch.ts'
import {unlockImpact} from '../audio.ts'
import {MatchSound} from '../heroes/matchSound.ts'
import bank from '../heroes/match.mp3'
import crestUrl from '../heroes/divine.webp?inline'
import {cutFrame,type Fragments} from '../scene/matchDeath.ts'
import {paintMoment} from '../scene/matchEffects.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'

export function duelEffects(match:Match,settings:Art['style']['hero']){
  const track=new MatchTrack(),sound=new MatchSound(bank)
  const crest=new Image()
  crest.src=crestUrl
  const pieces=new WeakMap<HTMLCanvasElement,Fragments>()
  let session:Match['duel']
  function frame(t:number){
    if(session!==match.duel){
      session=match.duel
      track.cancel()
      sound.stop()
      if(session)track.start('start',t,settings)
    }
    if(!session)return
    const a=match.arena
    if(a.finished&&!match.resolving&&track.action==='start'){
      track.start(a.shown[a.ownHero]?'win':a.shown[a.enemyHero]?'loss':'draw',t,settings)
    }
    const sample=track.sample(t,false)
    for(const cue of sample.cues)sound.cue(cue,settings[`${cue.effect}Voice`])?.catch(()=>{})
    return sample
  }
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
  return {frame,hero,connect}
}
