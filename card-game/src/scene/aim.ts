import type { Palette } from '../animation/energy.ts'
export type Point={x:number,y:number}
export type Circle=Point & {r:number}
export type ArrowStyle='classic'|'arc'|'segments'|'energy'
export type ArrowLayer='under'|'portraits'|'above'
export const defaults={
  layer:'portraits' as ArrowLayer,
  palette:'scarlet' as Palette, contour:100, intensity:100, particles:true,
  style:'arc' as ArrowStyle, curve:.32, dynamic:true, elasticity:80, width:7, head:24, glow:1, speed:1,
}
export type Settings=typeof defaults
export type Frame=Point & {dx:number,dy:number}

export function offset(p:Frame,along:number,side:number){
  return {x:p.x+p.dx*along-p.dy*side,y:p.y+p.dy*along+p.dx*side}
}

// Only the Bézier control point has memory. Pointer and rim coordinates stay live.
export class Bend {
  private current?:Point
  private goal?:Point
  get moving(){return this.current!==this.goal}
  reset(){this.current=this.goal=undefined}
  follow(point:Point,ms:number){
    this.goal=point
    if(!this.current || !ms || Math.hypot(point.x-this.current.x,point.y-this.current.y)<.05)
      this.current=point
    return this.current
  }
  advance(dt:number,ms:number){
    if(!this.current||!this.goal||!this.moving)return
    const k=ms?Math.exp(-dt/ms):0
    this.current={
      x:this.goal.x+(this.current.x-this.goal.x)*k,
      y:this.goal.y+(this.current.y-this.goal.y)*k,
    }
    this.follow(this.goal,ms)
  }
}

export function arrow(origin:Circle,end:Point & {r?:number},
  settings:Settings={...defaults,style:'classic'},fieldWidth=Infinity,fieldHeight=Infinity,bend?:Bend){
  const dx=end.x-origin.x,dy=end.y-origin.y
  const distance=Math.hypot(dx,dy)
  const length=distance-origin.r-(end.r??0)
  if(length<10){bend?.reset();return null}
  const x=dx/distance,y=dy/distance
  const start={x:origin.x+x*origin.r,y:origin.y+y*origin.r}
  const tip={x:end.x-x*(end.r??0),y:end.y-y*(end.r??0)}
  const classic=settings.style==='classic'
  const midX=(start.x+tip.x)/2,midY=(start.y+tip.y)/2
  const limit=(mid:number,delta:number,size:number)=>
    mid+Math.max(-Math.max(0,mid-12),Math.min(Math.max(0,size-mid-12),delta))
  const strength=classic?0:settings.curve*Math.min(length,310)
  const dynamic=settings.dynamic&&!classic
  const amount=strength*(dynamic?x:1-.35*Math.abs(x))
  const goal={
    x:limit(midX,(dynamic?Math.abs(y):-y)*amount,fieldWidth),
    y:dynamic?limit(midY,x*amount,fieldHeight):midY+x*amount,
  }
  if(!dynamic)bend?.reset()
  const control=dynamic&&bend?bend.follow(goal,settings.elasticity):goal
  // Limit residual travel on a sharp reversal or a sudden short drag.
  const lag=Math.hypot(control.x-goal.x,control.y-goal.y)
  const weight=lag?Math.min(1,length*.22/lag):0
  let cx=goal.x+(control.x-goal.x)*weight,cy=goal.y+(control.y-goal.y)*weight
  if(dynamic){
    // Keep both tangents pointing forward even at maximum curvature.
    const along=Math.abs((cx-midX)*x+(cy-midY)*y)
    const scale=along?Math.min(1,length*.42/along):1
    cx=limit(midX,(cx-midX)*scale,fieldWidth)
    cy=limit(midY,(cy-midY)*scale,fieldHeight)
  }
  function frame(t:number):Frame{
    const u=1-t
    const vx=u*(cx-start.x)+t*(tip.x-cx),vy=u*(cy-start.y)+t*(tip.y-cy)
    const n=Math.hypot(vx,vy)
    return {x:u*u*start.x+2*u*t*cx+t*t*tip.x,y:u*u*start.y+2*u*t*cy+t*t*tip.y,
      dx:vx/n,dy:vy/n}
  }
  return measure(frame,start,tip,Math.min(settings.head,length*.55),settings,classic?1:32)
}

// Both paths use the same distance coordinate for the ribbon, chevrons and particles.
export type Cubic=readonly [Point,Point,Point]
export function arcLength(frame:(t:number)=>Frame,start:Point,steps:number){
  const lengths=[0]
  let prev=start
  for(let i=1;i<=steps;i++){
    const next=frame(i/steps)
    lengths.push(lengths[i-1]+Math.hypot(next.x-prev.x,next.y-prev.y))
    prev=next
  }
  const total=lengths[steps]
  function at(distance:number){
    const s=Math.max(0,Math.min(total,distance))
    let lo=0,i=steps
    while(i-lo>1){
      const mid=(lo+i)>>1
      if(lengths[mid]<s)lo=mid
      else i=mid
    }
    return frame((i-1+(s-lengths[i-1])/(lengths[i]-lengths[i-1]))/steps)
  }
  function distance(t:number){
    const i=Math.min(steps-1,Math.floor(t*steps))
    return lengths[i]+(t*steps-i)*(lengths[i+1]-lengths[i])
  }
  return {total,at,distance}
}

function measure(frame:(t:number)=>Frame,start:Point,tip:Point,head:number,settings:Settings,steps:number,cubic?:Cubic){
  const {total,at}=arcLength(frame,start,steps)
  const axis=frame(1)
  const left=offset(axis,-head,-head*.56), right=offset(axis,-head,head*.56)
  const base=offset(axis,-head*.72,0)
  const shaft=total-head*.68
  const count=Math.max(1,Math.round(shaft/(settings.width*1.6+10)))
  return {start,tip,left,right,base,axis,at,total,head,shaft,count,cubic}
}
export type Path=ReturnType<typeof measure>

// Visible portrait circle in the 320px texture, excluding the stat badges.
export const rim=({x,y,r}:Circle)=>({x,y:y-r*.05,r:r*140.5/160})

export type Aim = {screen:Point,cursor:Point,id:number,sample:Point,direction?:Point}

export function directionAt(target:Circle,attacker:Point,cursor:Point,previous?:Point):Point{
  const dx=cursor.x-target.x,dy=cursor.y-target.y
  const distance=Math.hypot(dx,dy)
  if(distance>Math.max(4,target.r*.16))return {x:dx/distance,y:dy/distance}
  if(previous)return previous
  const x=attacker.x-target.x,y=attacker.y-target.y
  const length=Math.hypot(x,y)
  return length?{x:x/length,y:y/length}:{x:0,y:1}
}

export function attachment(target:Circle,direction:Point){
  return {x:target.x+target.r*direction.x,y:target.y+target.r*direction.y}
}

// Only crossing the screen-space threshold can change the ID. Smaller movements
// still update the visual sample without moving the hit-test anchor.
export function aimAt(previous:Aim|undefined,screen:Point,cursor:Point,
  hitTest:(point:Point)=>number,tolerance:number,slots?:Circle[],chosen=-1):Aim{
  if(previous && previous.sample.x===screen.x && previous.sample.y===screen.y)return previous
  const held=previous && Math.hypot(screen.x-previous.screen.x,screen.y-previous.screen.y)<tolerance
  const id=held?previous.id:hitTest(cursor)
  const aim:Aim={screen:held?previous.screen:screen,sample:screen,cursor,id}
  if(slots?.[chosen] && slots[id] && id!==chosen){
    const last=previous?.id===id?previous.direction:undefined
    aim.direction=directionAt(rim(slots[id]),rim(slots[chosen]),cursor,last)
  }
  return aim
}

// Project rear touches onto the facing semicircle. Latch the entry side
// behind the target rather than switching endpoints at the antipode.
export function frontNormal(source:Point,target:Point,p:Point,previous?:Point):Point{
  const dx=source.x-target.x,dy=source.y-target.y
  const d=Math.hypot(dx,dy)
  if(!d||dx*p.x+dy*p.y>d*1e-10)return p
  const cross=(v:Point)=>dx*v.y-dy*v.x
  const side=Math.sign(previous?cross(previous):0)||Math.sign(cross(p))||1
  return {x:-dy/d*side,y:dx/d*side}
}

export function approach(source:Circle,target:Circle,n:Point,settings:Settings,
  width:number,height:number,bend:Bend){
  const dx=source.x-target.x,dy=source.y-target.y
  const d=Math.hypot(dx,dy),gap=d-source.r-target.r
  if(gap<=.01){bend.reset();return null}
  const facing={x:dx/d,y:dy/d}
  const angle=Math.atan2(facing.x*n.y-facing.y*n.x,facing.x*n.x+facing.y*n.y)
  const rotate=(a:number)=>({
    x:facing.x*Math.cos(a)-facing.y*Math.sin(a),
    y:facing.x*Math.sin(a)+facing.y*Math.cos(a),
  })
  // Reserve both wings including the energy pulse. Near a wall, shorten
  // the available arc before reducing the head size.
  const size=Math.min(settings.head,(d-source.r)*.55)
  const room=(p:Point)=>{
    const tip=attachment(target,p)
    const axis={...tip,dx:-p.x,dy:-p.y}
    let available=Infinity
    for(const side of [-.56,.56]){
      const v=offset({...axis,x:0,y:0},-1,side)
      if(v.x)available=Math.min(available,((v.x>0?width:0)-tip.x)/v.x)
      if(v.y)available=Math.min(available,((v.y>0?height:0)-tip.y)/v.y)
    }
    return Math.max(0,available/1.12)
  }
  if(room(n)<size){
    let lo=0,hi=1
    for(let i=0;i<12;i++){
      const t=(lo+hi)/2
      if(room(rotate(angle*t))>=size)lo=t
      else hi=t
    }
    n=rotate(angle*lo)
  }
  const tip=attachment(target,n)
  const vx=tip.x-source.x,vy=tip.y-source.y
  const chord=Math.hypot(vx,vy)
  const head=Math.min(settings.head,room(n),.55*(chord-source.r))
  const reach=Math.min(chord*(.28+.24*settings.curve),room(n)*1.12)
  if(reach<.001){bend.reset();return null}
  const hx=n.x*reach,hy=n.y*reach
  // P2 lies on the outward radius. P1 stays in the convex-turn sector:
  // its coefficient of H exceeds its coefficient of the chord.
  const goal={x:source.x+.34*vx+.58*hx,y:source.y+.34*vy+.58*hy}
  const control=bend.follow(goal,settings.elasticity)
  const lag=((control.x-goal.x)*n.x+(control.y-goal.y)*n.y)/chord
  const factor=.58+Math.max(-.16,Math.min(.16,lag))
  const ax=.34*vx+factor*hx,ay=.34*vy+factor*hy
  const bx=vx+hx,by=vy+hy
  function frame(t:number):Frame{
    const u=1-t
    const x=source.x+t*(3*u*u*ax+3*u*t*bx+t*t*vx)
    const y=source.y+t*(3*u*u*ay+3*u*t*by+t*t*vy)
    const tx=u*u*ax+2*u*t*(bx-ax)-t*t*hx
    const ty=u*u*ay+2*u*t*(by-ay)-t*t*hy
    const length=Math.hypot(tx,ty)
    return {x,y,dx:tx/length,dy:ty/length}
  }
  // Trim the cubic at the attacker's rim without imposing a launch angle.
  let lo=0,hi=1
  for(let i=0;i<18;i++){
    const t=(lo+hi)/2,p=frame(t)
    if(Math.hypot(p.x-source.x,p.y-source.y)<source.r)lo=t
    else hi=t
  }
  return measure(t=>frame(hi+(1-hi)*t),frame(hi),tip,head,settings,64,
    [{x:ax,y:ay},{x:bx,y:by},{x:vx,y:vy}])
}
