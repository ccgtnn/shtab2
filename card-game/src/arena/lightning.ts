import {discharge,corona} from './discharge.ts'
import {sky,spells as timings} from '../animation/magic.ts'
import {surge} from '../animation/tempest.ts'
import {filament,introMs,lifetime,peak,reveal} from '../animation/thunder.ts'
import type {Hit} from '../animation/arena.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'

// Canvas equivalent of the lab's Pixi pass. Resolve both ends against the live layout.
export function lightning(c:CanvasRenderingContext2D,match:Match,art:Art,replaced:WeakSet<Hit>){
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
    if(!storm||replaced.has(hit))return
    const {index}=pulse,duration=lifetime(index,storm.spell)
    if(age>=duration)return
    const b=field.points[hit.to]
    if(storm.spell==='tempest'){
      if(age<0)return
      const power=Math.min(.8,1.54/Math.sqrt(storm.count??1)),t=age/duration
      const r=b.r*1.35
      c.globalAlpha=surge(age)*power
      c.drawImage(art.flash,b.x-r,b.y-r,2*r,2*r)
      const size=r*(.5+t)
      c.globalAlpha=(1-t)**2*power
      c.drawImage(art.ring,b.x-size,b.y-size,2*size,2*size)
      return
    }
    const heavy=storm.spell==='judgment'
    const a=heavy?sky(b,'judgment',0):field.points[storm.source]
    const pass=heavy?Math.min(2,Math.floor(Math.max(0,age)/75)):0
    const hot=peak({age:age-75*pass,fresh:false})
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
    const spark=storm.spell==='spark',fade=1-Math.max(0,age)/duration
    const reach=age>=0?1:reveal(hit.elapsed,hit.times.contact)
    if(!reach)return
    c.save()
    c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
    c.lineJoin='round';c.lineCap='round'
    const width=Math.max(1,Math.min(a.r,b.r)*(spark?.042:heavy?.15:.078))
    const chain=storm.spell===undefined
    if(chain)discharge(c,len,reach,width*1.12,pulse.chain+index,hit.times.contact+age,fade**1.8)
    else for(let strand=0;strand<(spark?1:3);strand++){
      c.beginPath()
      for(let i=0;i<=12;i++){
        const offset=filament(pulse.chain+strand+pass,index,hit.times.contact+age,i)
        c.lineTo(len*reach*i/12,offset*Math.min(len*.09,13+strand*6)*reach)
      }
      const alpha=fade**2*(heavy?.32+.68*hot:1)*(strand?.38:1)
      c.globalAlpha=.36*alpha;c.strokeStyle='#3c67ff';c.lineWidth=width*(strand?2:5);c.stroke()
      c.globalAlpha=alpha;c.strokeStyle=strand?'#71bcff':'#d5faff';c.lineWidth=width*(strand?.55:1);c.stroke()
    }
    c.restore()
    if(age>=0){
      if(chain)corona(c,b.x,b.y,b.r,age,fade**2)
      const r=b.r*(spark?1.3:2.2)
      c.globalAlpha=hot
      c.drawImage(art.flash,b.x-r,b.y-r,r*2,r*2)
      c.globalAlpha=fade**2
      const size=r*(1.5-fade)
      c.drawImage(art.ring,b.x-size,b.y-size,size*2,size*2)
    }
  }
  for(const hit of arena.tracks)if(hit.elapsed<hit.times.contact)arc(hit,hit.elapsed-hit.times.contact)
  for(const {hit,age} of spells.contacts.values())arc(hit,age)
  c.restore()
}
