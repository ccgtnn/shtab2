import type {Circle} from '../scene/aim.ts'
import {smooth} from './summon.ts'

// The time origin is the trigger's own start, including staggered deaths.
export function rattleFlight(from:Circle,to:Circle,age:number,hit:number,duration:number,late:boolean){
  if(age<0||age>=duration)return
  const dx=to.x-from.x,dy=to.y-from.y
  const d=Math.hypot(dx,dy)||1
  const length=Math.max(0,d-to.r*.82)
  const nx=dx/d,ny=dy/d
  const bend=Math.min(length*.18,from.r*1.12)*(dx<0?-1:1)
  const u=age/hit,after=Math.max(0,age-hit)/(duration-hit)
  const head=late?Number(age>=hit):smooth((u-.22)/.78)
  const beam=(late?head:smooth((u-.2)/.23))*(1-smooth(after/.42))
  const charge=smooth(u/.35)*(1-smooth((u-.58)/.61))
  const burst=age<hit?0:1-smooth(after/.78)
  return {from,to,nx,ny,bend,length,head,beam,charge,burst,u,after,late}
}
export type Flight=NonNullable<ReturnType<typeof rattleFlight>>
export function trailPoint(f:Flight,k:number,offset=0){
  const {from,nx,ny,length,bend}=f
  const arc=k*(1-k)*4*(bend+offset)
  return {x:from.x+nx*length*k-ny*arc,y:from.y+ny*length*k+nx*arc}
}
