import type { Circle, Point } from '../scene/aim.ts'

export const fadeMs=100

export class Contour {
  private remaining=0
  private active=false
  get visible(){return this.remaining>0}
  get alpha(){
    const t=this.remaining/fadeMs
    return t*t*(3-2*t)
  }
  setActive(active:boolean){
    this.active=active
    if(active)this.remaining=fadeMs
  }
  advance(dt:number){
    if(!this.active)this.remaining=Math.max(0,this.remaining-dt)
  }
  reset(){
    this.active=false
    this.remaining=0
  }
}

// Both half-rings approach the exact path origin, including a trimmed cubic.
export function streamPoint(rim:Circle,exit:Point,side:number,t:number){
  if(t>=1)return exit
  const angle=Math.atan2(exit.y-rim.y,exit.x-rim.x)+side*Math.PI*(1-t)
  const r=rim.r+Math.min(3,rim.r*.1)*Math.min(1,(1-t)*6)
  return {x:rim.x+r*Math.cos(angle),y:rim.y+r*Math.sin(angle)}
}
