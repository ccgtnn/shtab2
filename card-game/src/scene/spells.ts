import {clamp} from '../animation/death.ts'
import {sky,spells,type Cast} from '../animation/magic.ts'
import {peak,reveal,type Echo} from '../animation/thunder.ts'
import type {Arena,Hit} from '../animation/arena.ts'
import type {Timeline} from '../animation/timeline.ts'
import {rim,type Circle,type Point} from './aim.ts'
import type {Electricity} from './electricity.ts'

function eclipse(fx:Electricity,p:Circle,power:number){
  for(let i=1;i<=5;i++)fx.shade.circle(p.x,p.y+p.r,p.r*(1.6+i*.49))
    .fill({color:0x02051b,alpha:.084*clamp(power)})
}

export function chargeSpell(fx:Electricity,c:Cast,t:Timeline,arena:Arena){
  const {kind,power}=c,ms=spells[kind].charge-c.wait
  const u=clamp(ms/Math.max(1,spells[kind].charge))
  if(kind==='bolt')fx.orb(t.source(arena.ownHero),u,power,true,1)
  if(kind==='judgment'){
    const a=sky(rim(t.points[c.to]),kind,0)
    eclipse(fx,a,u*power)
    fx.orb({...a,r:a.r*1.65},u,power,true,2)
    fx.ring(a,1-u,power*.6,0,0)
  }
  if(kind!=='tempest')return 0
  // One cloud bridges the row. The last 90 ms hold the charge.
  const build=clamp(ms/300)
  let last:Circle|undefined
  arena.row(1).forEach((id,i)=>{
    const p=sky(rim(t.points[id]),kind,i)
    const energy=clamp(build*1.5-i*.07)*power
    fx.orb(p,build,.65*energy,false,i)
    if(last)fx.channel(last,p,t.visualSeed,i,Math.min(ms,300),1,
      energy*(.32+.18*Math.sin(ms*.042+i)),.25*energy)
    last=p
  })
  return .2*build*clamp(power)
}

export function lead(fx:Electricity,hit:Hit,a:Circle,end:Point,seed:number){
  const {index,storm}=hit.pulse!,{power,spell}=storm!
  const u=reveal(hit.elapsed,hit.times.contact)
  if(spell==='judgment')eclipse(fx,a,power)
  if(spell==='tempest')fx.orb(a,1,.62*power*(1-u),false,index)
  fx.channel(a,end,seed,index,hit.elapsed-hit.times.contact,u,power*.67,0,spell==='judgment'?2:1)
  return spell==='tempest' ? .2*clamp(power):0
}

export function discharge(fx:Electricity,e:Echo,a:Circle,b:Circle,end:Point){
  const kind=e.spell!,heavy=kind==='judgment',area=kind==='tempest',weak=kind==='spark'
  const {age,index,seed}=e,t=age/spells[kind].tail
  const power=e.power*(area?Math.min(.8,1.54/Math.sqrt(e.count!)):1)
  const pass=heavy?Math.min(2,Math.floor(age/75)):0
  const local=age-75*pass
  const hot=heavy?Math.max(e.fresh?1:0,(1-clamp(local/64))**2):peak(e)
  const trail=(1-t)**2
  const glow=power*(hot*.8+trail*.2)
  if(heavy)eclipse(fx,a,power*trail)
  fx.channel(a,end,seed+pass,index,age,1,glow,weak ? .27*glow:glow,heavy?2.65:weak ? .73:1.25)
  if(!weak&&!area){
    for(const side of [-1,1]){
      fx.channel(a,{x:end.x+b.r*.3*side,y:end.y},seed+side*5,index,age,1,glow*.58,0)
    }
  }
  if(glow>.01)fx.contact(b,end,b.r*(weak?1.45:area?2.7:heavy?5:4),.7*index+pass,glow,.19*glow)
  if(weak)return
  fx.ring(b,t,power,area?Math.min(5,Math.floor(21/e.count!)):9,seed+index,heavy?2.2:area ? .65:1.35)
  if(heavy){
    // Three strikes at 0, 75 and 150 ms share the same gameplay contact.
    for(let i=0;i<6;i++){
      const angle=seed+i*Math.PI/3,distance=b.r*(1.1+1.6*clamp(age/190))
      const tip={x:b.x+Math.cos(angle)*distance,y:b.y+Math.sin(angle)*distance*.62}
      fx.channel(b,tip,seed,i,age,clamp(age/90),glow*.74,0)
    }
  }
}
