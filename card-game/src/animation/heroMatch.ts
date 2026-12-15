import type {Style} from './reaction.ts'

export type Effect='entrance'|'death'|'victory'
export type Scenario=Effect|'start'|'win'|'loss'|'draw'
export type Timing={entranceMs:number,deathMs:number,victoryMs:number,matchSpeed:number}
export type Pose={effect:Effect|'idle'|'gone',t:number}
export type Cue={effect:Effect,ms:number,accent?:true}
export type Sample={ally:Pose,enemy:Pose,cues:Cue[],running:boolean}
export type Variants=Record<Effect,Style>

const idle:Pose={effect:'idle',t:0}
const gone:Pose={effect:'gone',t:1}
export const resting:Sample={ally:idle,enemy:idle,cues:[],running:false}

export function schedule(action:Scenario,s:Timing & Partial<Variants>){
  const ending=action==='win'||action==='loss'
  const first:Effect=action==='start'?'entrance':ending||action==='draw'?'death':action
  const duration=s[`${first}Ms`]
  const length=duration+(ending?s.victoryMs:0)
  const events:Cue[]=[]
  function add(effect:Effect,start:number,ms:number){
    const peak=effect==='entrance'?(s.entrance==='C'?.68:.8):effect==='death'?.92:.42
    events.push({effect,ms:start},{effect,ms:Math.round(start+ms*peak),accent:true})
  }
  add(first,0,duration)
  if(ending)add('victory',duration,s.victoryMs)
  return {action,first,duration,length,events,speed:s.matchSpeed/100}
}

// Both sides share the same playhead and sound edges, including simultaneous deaths.
export class MatchTrack {
  private plan?:ReturnType<typeof schedule>
  private lastTime=0
  private elapsed=0
  private previous=-1
  private cycle=0
  get action(){return this.plan?.action}
  start(action:Scenario,now:number,s:Timing){
    this.plan=schedule(action,s)
    this.lastTime=now
    this.elapsed=0
    this.previous=-1
    this.cycle=0
  }
  cancel(){this.plan=undefined}
  sample(now:number,loop:boolean,percent?:number):Sample{
    if(!this.plan)return resting
    const {action,first,duration,length,events,speed}=this.plan
    this.elapsed+=Math.max(0,now-this.lastTime)*1000*(percent===undefined?speed:percent/100)
    this.lastTime=now
    const elapsed=Math.round(this.elapsed)
    const period=length+700
    if(loop)this.cycle=Math.floor(elapsed/period)
    const offset=this.cycle*period
    const local=elapsed-offset
    // Do not queue missed loops after a stalled frame.
    const cues=events.filter(e=>offset+e.ms>this.previous&&e.ms<=local)
    this.previous=elapsed
    const running=loop||local<length
    const pose:Pose=local>=duration?(first==='death'?gone:idle):{effect:first,t:local/duration}
    if(action==='start'||action==='draw')return {ally:pose,enemy:pose,cues,running}
    if(action==='win'||action==='loss'){
      const winner:Pose=local<duration||local>=length?idle:{effect:'victory',t:(local-duration)/(length-duration)}
      return {ally:action==='win'?winner:pose,enemy:action==='win'?pose:winner,cues,running}
    }
    return {ally:pose,enemy:idle,cues,running}
  }
}
