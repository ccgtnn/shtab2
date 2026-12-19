import {impact,smooth} from './summon.ts'
import type {Circle} from '../scene/aim.ts'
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
      const at=step.sound==='knock'?step.ms*impact.G:0
      if(!this.started&&this.elapsed>=at){
        if(step.sound!=='off')cue(step.sound)
        this.started=true
      }
      if(this.elapsed<step.ms)return {step,progress:this.elapsed/step.ms}
      this.elapsed-=step.ms
      this.index++
      this.started=false
    }
  }
}

export type Places={hero:Circle,enemy?:Circle,target?:Circle,unit?:Circle}
export function playPose(step:PlayStep,p:number,places:Places){
  const a=places[step.from??'hero']??places.hero
  const b=places[step.to??'hero']??places.hero
  const t=smooth(p/(step.motion==='drop'?impact.G:.73))
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,r:a.r+(b.r-a.r)*t}
}
