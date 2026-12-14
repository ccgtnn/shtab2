import { arcLength,type Circle,type Point,type Frame,type Cubic } from '../scene/aim.ts'

export type Field={width:number,height:number}
export type Mode='straight'|'arc'|'guide'
export const routeDefaults={mode:'guide' as Mode,bend:100,lean:100,trail:100,color:0x9bfff4}
export type RouteOptions=typeof routeDefaults
export type Snapshot=Cubic|'straight'
export type Route=ReturnType<typeof prepare>
export type Flight={total:number,at:(distance:number)=>Frame}

// Control points in a unit chord frame. Moving either end only changes the
// similarity transform and the cut distance, never the length table.
export function prepare(a:Circle,b:Circle,options:RouteOptions,snapshot?:Snapshot,field?:Field,lift=0){
  const settings={...options}
  const {mode}=settings
  if(mode==='straight'||(mode==='guide'&&snapshot==='straight'))return {settings,field}
  const vx=b.x-a.x,vy=b.y-a.y,d=Math.hypot(vx,vy)
  if(d<=a.r+b.r)return {settings,field}
  const local=({x,y}:Point)=>({x:(vx*x+vy*y)/(d*d),y:(vx*y-vy*x)/(d*d)})
  const factor=mode==='arc'?settings.bend/100:1
  const side=vx===0 ? .32:vx/d
  const bend=side*factor*.26*Math.min(1,(d-a.r-b.r)/180,340/d)
  const [p,q,e]=mode==='guide'&&snapshot&&snapshot!=='straight'
    ?snapshot.map(local)
    :[{x:1/3,y:bend},{x:2/3,y:bend},{x:1,y:0}]
  if(field){
    // Retreat the control polygon toward the centre line as a whole. A cubic
    // stays in its convex hull, so there is no per-frame clipping at a wall.
    let weight=1
    const margin=a.r*(1+lift)*1.12+2
    for(const [i,c] of [p,q,e].entries()){
      const u=(i+1)/3
      const limit=(base:number,delta:number,size:number)=>{
        const room=(delta<0?base:size-base)-margin
        if(Math.abs(delta)>1e-7)weight=Math.min(weight,Math.max(0,room)/Math.abs(delta))
      }
      limit(a.x+u*vx,(c.x-u)*vx-c.y*vy,field.width)
      limit(a.y+u*vy,(c.x-u)*vy+c.y*vx,field.height)
    }
    for(const [i,c] of [p,q,e].entries()){
      const u=(i+1)/3
      c.x=u+(c.x-u)*weight
      c.y*=weight
    }
  }
  if(Math.max(Math.abs(p.y),Math.abs(q.y),Math.abs(e.y))<1e-7)return {settings,field}
  function frame(t:number):Frame{
    const u=1-t
    const x=t*(3*u*u*p.x+3*u*t*q.x+t*t*e.x)
    const y=t*(3*u*u*p.y+3*u*t*q.y+t*t*e.y)
    const dx=u*u*p.x+2*u*t*(q.x-p.x)+t*t*(e.x-q.x)
    const dy=u*u*p.y+2*u*t*(q.y-p.y)+t*t*(e.y-q.y)
    const n=Math.hypot(dx,dy)||1
    return {x,y,dx:dx/n,dy:dy/n}
  }
  const start=frame(0)
  const steps=64
  const radii=[1]
  const table=arcLength(t=>{
    const f=frame(t)
    radii.push((1-f.x)**2+f.y**2)
    return f
  },start,steps)
  const gap=Math.hypot(1-e.x,e.y)
  let ratio=-1,cut=0
  function clip(radius:number){
    if(radius===ratio)return cut
    ratio=radius
    // The original tip can fall short after a large resize. Continue radially.
    if(radius<gap)return cut=table.total+gap-radius
    // Locate the first crossing using the same samples as the length table.
    const squared=radius*radius
    let index=1
    while(index<steps && radii[index]>squared)index++
    let lo=(index-1)/steps,hi=index/steps
    for(let i=0;i<24;i++){
      const t=(lo+hi)/2,u=1-t
      const x=1-t*(3*u*u*p.x+3*u*t*q.x+t*t*e.x)
      const y=t*(3*u*u*p.y+3*u*t*q.y+t*t*e.y)
      if(x*x+y*y>squared)lo=t
      else hi=t
    }
    return cut=table.distance(hi)
  }
  let cached:{home:Circle,target:Circle,flight:Flight}|undefined
  function path(home:Circle,target:Circle):Flight{
    if(cached && home.x===cached.home.x && home.y===cached.home.y && home.r===cached.home.r &&
      target.x===cached.target.x && target.y===cached.target.y && target.r===cached.target.r)
      return cached.flight
    const x=target.x-home.x,y=target.y-home.y,len=Math.hypot(x,y)||1
    const total=len*clip((home.r+target.r)/len)
    function at(s:number):Frame{
      const u=s/len
      const f=u<0?start:table.at(u)
      const extra=u<0?u:Math.max(0,u-table.total)
      const px=f.x+extra*f.dx,py=f.y+extra*f.dy
      return {x:home.x+x*px-y*py,y:home.y+y*px+x*py,
        dx:(x*f.dx-y*f.dy)/len,dy:(y*f.dx+x*f.dy)/len}
    }
    const flight={total,at}
    cached={home,target,flight}
    return flight
  }
  return {settings,field,path}
}

// A shallow circular arc has a linear distance parameter and a shorter
// sweep than the forward turn. Negative progress continues past home.
export function returnArc(a:Point,end:Frame,turn:number,progress:number){
  const x=end.x-a.x,y=end.y-a.y
  const half=turn*.12
  if(Math.abs(half)<1e-5)return {x:a.x+x*progress,y:a.y+y*progress}
  const angle=half*(2*progress-1)
  const along=.5+.5*Math.sin(angle)/Math.sin(half)
  const side=.5*(Math.cos(half)-Math.cos(angle))/Math.sin(half)
  return {x:a.x+x*along-y*side,y:a.y+y*along+x*side}
}

export function keepOutside(p:Point,center:Point,r:number){
  const x=p.x-center.x,y=p.y-center.y
  const n=Math.hypot(x,y)
  if(n>=r||!n)return
  p.x=center.x+x*r/n
  p.y=center.y+y*r/n
}

// Reserve space for the peak lift once, before the windup starts.
export function pullRoom(a:Circle,dx:number,dy:number,lift:number,field?:Field){
  if(!field)return Infinity
  const margin=a.r*(1+lift)*1.12+1
  const room=(x:number,v:number,size:number)=>Math.abs(v)<1e-7?Infinity:
    ((v>0?x:size-x)-margin)/Math.abs(v)
  return Math.max(0,Math.min(room(a.x,dx,field.width),room(a.y,dy,field.height)))
}

// Stat discs sit below the pivot at (±98,103), outer radius 54 in texture units.
// Ease only the last part of a bank when a disc would swing outside the field.
export function safeBank(angle:number,p:Point,r:number,field?:Field){
  if(!field||!angle)return angle
  const scale=r/140.5
  const side=angle>0?p.x:field.width-p.x
  const limit=Math.max(0,Math.min((side/scale-152)/103,((field.height-p.y)/scale-157)/98))
  if(!limit)return 0
  const amount=Math.abs(angle)
  if(amount<limit*.75)return angle
  return Math.sign(angle)*limit*(.75+.25*Math.tanh(4*amount/limit-3))
}
