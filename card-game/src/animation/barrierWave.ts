import {smooth} from './summon.ts'

// Map a flat lattice onto a hemisphere with an orthographic camera.
export function projectCell(x:number,y:number){
  const d=Math.hypot(x,y)
  const scale=d?118*Math.sin(Math.min(1,d/142)*Math.PI/2)/d:1
  return {x:x*scale,y:y*scale}
}

export function barrierWave(age:number){
  if(age<0||age>=450)return
  const theta=Math.PI*Math.min(1,age/310)
  return {theta,x:118*Math.cos(theta),height:118*Math.sin(theta),
    flash:1-smooth(age/166),alpha:1-smooth((age-244)/206)}
}
