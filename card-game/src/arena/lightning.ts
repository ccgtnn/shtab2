import type {Circle} from '../scene/aim.ts'
import {sky,type Strike,spells as timings} from '../animation/magic.ts'
import {surge} from '../animation/tempest.ts'
import {filament,introMs,lifetime,peak,reveal} from '../animation/thunder.ts'
import type {Hit} from '../animation/arena.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'

// Canvas equivalent of the lab's Pixi pass. Resolve both ends against the live layout.
export function lightning(c:CanvasRenderingContext2D,match:Match,art:Art){
  const {spells,field,arena}=match
  const charge=spells.chains.charge
  c.save()
  c.globalCompositeOperation='lighter'
  if(charge){
    const p=field.points[charge.source],t=charge.elapsed/introMs,r=p.r*(.16+t)
    c.globalAlpha=.25+.75*t
    c.drawImage(art.orb,p.x-r,p.y-r,2*r,2*r)
  }
  for(const cast of spells.magic.pending){
    if(cast.kind!=='bolt'&&cast.kind!=='judgment')continue
    const heavy=cast.kind==='judgment'
    const p=heavy?sky(field.points[cast.to],cast.kind,0):field.points[arena.ownHero]
    const t=1-cast.wait/timings[cast.kind].charge,r=p.r*(.15+t)*(heavy?1.65:1)
    c.globalAlpha=.2+.8*t
    c.drawImage(art.orb,p.x-r,p.y-r,2*r,2*r)
    if(heavy){
      const b=field.points[cast.to],d=b.r*(2-t)
      c.drawImage(art.ring,b.x-d,b.y-d,2*d,2*d)
    }
  }
  function arc(hit:Hit,age:number){
    const pulse=hit.pulse!,storm=pulse.storm
    if(!storm||pulse.fx)return
    drawArc(c,art,field.points[storm.source],field.points[hit.to],storm.spell,age,hit.elapsed,hit.times.contact,pulse.chain,pulse.index,storm.count)
  }
  for(const hit of arena.tracks)if(hit.elapsed<hit.times.contact)arc(hit,hit.elapsed-hit.times.contact)
  for(const {hit,age} of spells.contacts.values())arc(hit,age)
  c.restore()
}

export function drawArc(c:CanvasRenderingContext2D,art:Pick<Art,'flash'|'ring'>,from:Circle,b:Circle,spell:Strike|undefined,
  age:number,elapsed:number,contact:number,seed=0,index=0,count=1,intensity=1){
  if(!intensity)return
  const light=(alpha:number)=>Math.min(1,alpha*intensity)
  const duration=lifetime(index,spell)
  if(age>=duration)return
  if(spell==='tempest'){
    if(age<0)return
    const power=Math.min(.8,1.54/Math.sqrt(count??1)),t=age/duration
    const r=b.r*1.35
    c.globalAlpha=light(surge(age)*power)
    c.drawImage(art.flash,b.x-r,b.y-r,2*r,2*r)
    const size=r*(.5+t)
    c.globalAlpha=light((1-t)**2*power)
    c.drawImage(art.ring,b.x-size,b.y-size,2*size,2*size)
    return
  }
  const heavy=spell==='judgment'
  const a=heavy?sky(b,'judgment',0):from
  const pass=heavy?Math.min(2,Math.floor(Math.max(0,age)/75)):0
  const hot=peak({age:age-75*pass,fresh:false})
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  const spark=spell==='spark',fade=1-Math.max(0,age)/duration
  const reach=age>=0?1:reveal(elapsed,contact)
  if(!reach)return
  c.save()
  c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
  c.lineJoin='round';c.lineCap='round'
  const width=Math.max(1,Math.min(a.r,b.r)*(spark?.042:heavy?.15:.078))
  for(let strand=0;strand<(spark?1:3);strand++){
    c.beginPath()
    for(let i=0;i<=12;i++){
      const offset=filament(seed+strand+pass,index,contact+age,i)
      c.lineTo(len*reach*i/12,offset*Math.min(len*.09,13+strand*6)*reach)
    }
    const alpha=fade**2*(heavy?.32+.68*hot:1)*(strand?.38:1)
    c.globalAlpha=light(.36*alpha);c.strokeStyle='#3c67ff';c.lineWidth=width*(strand?2:5);c.stroke()
    c.globalAlpha=light(alpha);c.strokeStyle=strand?'#71bcff':'#d5faff';c.lineWidth=width*(strand?.55:1);c.stroke()
  }
  c.restore()
  if(age>=0){
    const r=b.r*(spark?1.3:2.2)
    c.globalAlpha=light(hot)
    c.drawImage(art.flash,b.x-r,b.y-r,r*2,r*2)
    c.globalAlpha=light(fade**2)
    const size=r*(1.5-fade)
    c.drawImage(art.ring,b.x-size,b.y-size,size*2,size*2)
  }
}
