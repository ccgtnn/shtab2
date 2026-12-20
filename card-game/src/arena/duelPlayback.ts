import {MatchTrack} from '../animation/heroMatch.ts'
import type {MatchSound} from '../heroes/matchSound.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'

export function duelPlayback(match:Match,settings:Art['style']['hero'],sound:Pick<MatchSound,'stop'|'cue'>,paused:()=>boolean){
  const track=new MatchTrack()
  let session:Match['duel']
  function stop(){
    session=undefined
    track.cancel()
    sound.stop(true)
  }
  function frame(t:number){
    if(session!==match.duel){
      if(session)stop()
      // A redraw behind the handoff dialog must not consume the first cue.
      if(paused())return
      session=match.duel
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
  return {frame,stop}
}
