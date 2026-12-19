import type {PlayStep} from '../domain/playFx.ts'

export class PlayTrack {
  private index=0
  private elapsed=0
  private started=false
  private steps:PlayStep[]
  constructor(steps:PlayStep[]){this.steps=steps}
  advance(dt:number,cue:(sound:PlayStep['sound'])=>void){
    this.elapsed+=Math.max(0,dt)
    while(this.index<this.steps.length){
      const step=this.steps[this.index]
      if(!this.started&&step.sound!=='off')cue(step.sound)
      this.started=true
      if(this.elapsed<step.ms)return {step,progress:this.elapsed/step.ms}
      this.elapsed-=step.ms
      this.index++
      this.started=false
    }
  }
}
