import {smooth} from './summon.ts'

export const particleLimit=160
export type Kind='A'|'B'|'C'|'D'
type Pair<T>={from:T,to:T,kind:Kind}
type Timing={changeDuration:number,changeSpeed:number}

export function phase(t:number){
  const energy=smooth(t/.42)*smooth((1-t)/.42)
  const visibility=smooth((Math.abs(t-.5)-.025)/.415)
  return {energy,visibility}
}

// Time is supplied by the scene in seconds. No scheduled callbacks survive a cancel.
export class Change<T>{
  private last?:Pair<T>
  private run?:Pair<T>&{previous:number,elapsed:number,face:T,lead:number}

  get running(){return !!this.run}
  get canReplay(){return !!this.last&&!this.running}

  start(from:T,to:T,kind:Kind,now:number){
    if(this.run||from===to)return false
    this.run={from,to,kind,previous:now,elapsed:0,face:from,lead:0}
    return true
  }
  replay(face:T,now:number){
    if(this.run||!this.last)return false
    this.run={...this.last,face,previous:now,elapsed:0,lead:face===this.last.from?0:200}
    return true
  }
  cancel(){this.run=undefined}
  reset(){this.cancel();this.last=undefined}

  advance(now:number,settings:Timing,loop:boolean){
    const run=this.run
    if(!run)return
    const {changeDuration:duration,changeSpeed}=settings
    run.elapsed+=Math.max(0,now-run.previous)*10*changeSpeed
    run.previous=now
    // Round the sampled time only. Fractional frame deltas must not delay a boundary.
    let elapsed=Math.round(run.elapsed*1e6)/1e6
    const before=run.face
    const cycle=duration+450
    // Resolve whole skipped cycles arithmetically, without firing stale transitions.
    if(loop&&elapsed>=run.lead+cycle){
      const count=Math.floor((elapsed-run.lead)/cycle)
      run.elapsed-=count*cycle
      elapsed-=count*cycle
      if(count%2)[run.from,run.to]=[run.to,run.from]
      this.last={from:run.to,to:run.from,kind:run.kind}
    }
    const t=Math.max(0,Math.min(1,(elapsed-run.lead)/duration))
    const veil=elapsed<run.lead?smooth(1-Math.abs(2*elapsed/run.lead-1)):0
    if(elapsed>=run.lead/2)run.face=t<.5?run.from:run.to
    if(t===1){
      this.last={from:run.from,to:run.to,kind:run.kind}
      if(!loop)this.cancel()
    }
    return {face:run.face,changed:run.face!==before,kind:run.kind,t,veil,running:this.running,...phase(t)}
  }
}
export type ChangeFrame<T>=NonNullable<ReturnType<Change<T>['advance']>>
