import { keepOutside,pullRoom,safeBank,returnArc,type Route } from './route.ts'
import type { Hit } from './arena.ts'

const response={
  flesh:{amplitude:.78,speed:1.22},
  metal:{amplitude:1.24,speed:2.55},
  stone:{amplitude:.62,speed:.86},
  shield:{amplitude:1,speed:1.85},
}
type Circle = {x:number,y:number,r:number}
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
function smooth(t:number){
  const x=clamp(t)
  return x*x*(3-2*x)
}

export function kick(hit:Pick<Hit,'material'|'params'>,back:number){
  const {amplitude,speed}=response[hit.material]
  return hit.params.recoil*amplitude*Math.sin(speed*Math.PI*back)*(1-back)**2*1.95
}

// Sample from rest positions every frame, including after a layout change.
export function motion(a:Circle,b:Circle,hit:Hit,route?:Route,bias=0){
  const {elapsed:t,params:p,times}=hit
  const distance=Math.hypot(b.x-a.x,b.y-a.y)
  const flight=route?.path?.(a,b)
  const travel=flight?.total??Math.max(0,distance-a.r-b.r)
  const end=flight?.at(travel)
  const dx=end?.dx??(b.x-a.x)/(distance||1),dy=end?.dy??(b.y-a.y)/(distance||1)
  const start=flight?.at(0)
  const room=pullRoom(a,start?.dx??dx,start?.dy??dy,p.lift,route?.field)
  const wind=t/p.windup
  const dash=clamp((t-p.windup)/p.dash)
  const back=clamp((t-times.bounce)/p.recovery)
  const age=t-times.contact
  const load=smooth((wind-.18)/.82)
  const lift=smooth(wind/.55)*(1-smooth(dash))
  const lean=dx*.75+(dx<0?-.25:.25)
  let offset:number, scale:number, angle:number
  if(age<0){
    const pull=Math.min(room,a.r*p.pull)*load
    offset=-pull+(travel+pull)*dash**(2.6+.65*bias)
    scale=1+p.lift*lift
    angle=p.tilt*lean*load*(2*smooth(dash)-1)
  }else{
    // Fast separation, then brake just beyond home and settle exactly at rest.
    const settle=smooth((back-.72)/.28)
    const over=Math.min(room*.45,a.r*p.pull*.45,travel*.12)
    // A short kick from the rim leads into a longer, eased glide home.
    const kick=Math.min(.32,a.r*(.72+.23*bias)/Math.max(1,travel))
    const retreat=kick*(1-(1-clamp(back/.22))**2)+(1-kick)*smooth(back/.72)
    offset=travel*(1-retreat)-over*(retreat-settle)
    scale=1+p.lift*.55*Math.sin(Math.PI*back)*(1-back)
    angle=p.tilt*lean*(1-1.35*retreat+.35*settle)
  }
  let position={x:a.x+dx*offset,y:a.y+dy*offset}
  let nx=dx,ny=dy
  if(flight && start && end){
    const turn=Math.atan2(start.dx*dy-start.dy*dx,start.dx*dx+start.dy*dy)
    const bank=Math.sin(turn*.7)*p.tilt
    if(age<0){
      const f=flight.at(offset)
      position=f
      const steering=Math.atan2(start.dx*f.dy-start.dy*f.dx,start.dx*f.dx+start.dy*f.dy)
      angle+=bank*load*(smooth(dash)-.45)+p.tilt*.45*Math.sin(steering)
    }else{
      position=returnArc(a,end,turn,offset/(travel||1))
      const inertia=.55*bank+p.tilt*.45*Math.sin(turn)
      angle+=inertia*(1-smooth(back))+.32*bank*Math.sin(2*Math.PI*back)*(1-back)
    }
    const radius=Math.hypot(b.x-end.x,b.y-end.y)||1
    nx=(b.x-end.x)/radius
    ny=(b.y-end.y)/radius
  }
  const recoil=b.r*kick(hit,back)
  const pulse=clamp(age/150)
  const shake=age<0?0:p.shake*Math.sin(pulse*5*Math.PI)*(1-pulse)**2
  const target={x:b.x+dx*recoil,y:b.y+dy*recoil,angle:-lean*recoil/b.r*.36}
  if(flight)keepOutside(position,target,a.r*scale+b.r)
  const settings=route?.settings
  return {
    attacker:{x:position.x,y:position.y,scale,angle:safeBank(angle*((settings?.lean??100)/100),position,a.r*scale,route?.field)},
    target,point:{x:b.x-nx*b.r,y:b.y-ny*b.r},
    dx,dy,nx,ny,age,shake,flight,offset,color:settings?.color??0x9bfff4,
    trail:Math.sin(Math.PI*dash**(2+.45*bias))**2*(settings?.trail??100)/100,
  }
}
