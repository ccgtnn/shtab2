import {Change,type ChangeFrame,type Kind} from './heroChange.ts'

type Profile={changeKind:Kind,changeDuration:number}
export type HeroSample={face:string,frame?:ChangeFrame<string>}
type Entry={sample:HeroSample,track:Change<string>,timing:{changeSpeed:number,changeDuration:number}}

// Seats survive local handoff and the bot's turn. Only a new game clears a replacement.
export function heroChanges(){
  const entries=new Map<number,Entry>()
  let session:object|undefined
  function sync(next?:object){
    if(session===next)return
    entries.clear()
    session=next
  }
  function replace(seat:number,base:string,to:string,now:number,profile:Profile,kind=profile.changeKind){
    const prior=entries.get(seat)
    if(prior?.track.running)return false
    const face=prior?.sample.face??base
    const track=new Change<string>()
    if(!track.start(face,to,kind,now))return false
    // Workshop playback speed is for inspection only.
    entries.set(seat,{sample:{face},track,timing:{changeDuration:profile.changeDuration,changeSpeed:100}})
    return true
  }
  function sample(seat:number,now:number){
    const entry=entries.get(seat)
    if(!entry)return
    const frame=entry.track.advance(now,entry.timing,false)
    if(frame)entry.sample={face:frame.face,frame:frame.running?frame:undefined}
    return entry.sample
  }
  return {sync,replace,sample,get running(){for(const e of entries.values())if(e.track.running)return true;return false}}
}
