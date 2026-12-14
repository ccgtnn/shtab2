export type Point={x:number,y:number}
export type Circle=Point & {r:number}
export type ArrowStyle='classic'|'arc'|'segments'|'energy'
export const defaults={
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
  // Invert cumulative chord lengths to sample the quadratic by distance.
  const steps=classic?1:32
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
    let i=1
    while(i<steps && lengths[i]<s)i++
    return frame((i-1+(s-lengths[i-1])/(lengths[i]-lengths[i-1]))/steps)
  }
  const head=Math.min(settings.head,length*.55)
  const axis=frame(1)
  const left=offset(axis,-head,-head*.56), right=offset(axis,-head,head*.56)
  const base=offset(axis,-head*.72,0)
  const shaft=total-head*.68
  const count=Math.max(1,Math.round(shaft/(settings.width*1.6+10)))
  return {start,tip,left,right,base,axis,at,total,head,shaft,count}
}
export type Path=NonNullable<ReturnType<typeof arrow>>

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
