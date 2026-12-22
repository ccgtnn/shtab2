import {stormView} from '../animation/spellAtmosphere.ts'
import {noise} from '../summon/stage.ts'
import {discharge} from './discharge.ts'
import {spells} from '../animation/magic.ts'
import {network,surge} from '../animation/tempest.ts'
import {clamp} from '../animation/death.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {Board} from './layout.ts'

// One backdrop behind both heroes. Use the frozen row until the last flash,
// including slots whose occupants died at the shared contact.
export function storm(c:CanvasRenderingContext2D,match:Match,b:Board,art:Art){
  const cast=match.spells.magic.pending.find(p=>p.kind==='tempest')
  const flight=match.arena.tracks.find(h=>h.pulse?.storm?.spell==='tempest'&&h.elapsed<h.times.contact)
  const first=match.spells.contacts.values().next().value
  const age=first?.hit.pulse?.storm?.spell==='tempest'?first.age:undefined
  if(!cast&&!flight&&age===undefined)return
  const {charge,dash,tail}=spells.tempest
  const ms=charge+(cast?-cast.wait:flight?flight.elapsed:dash+age!)
  const power=clamp(ms/350)*(1-clamp((ms-charge-dash)/tail))**1.35
  const hot=age===undefined?0:surge(age)
  const flicker=ms>350&&ms<650?Math.sin(Math.PI*(ms-350)/300)**2*(.56+.44*Math.sin(ms*.051)):0
  const {hero,row:targets,flip}=stormView(match.field.points[match.arena.enemyHero],b.sides[0].row,b.h)
  const w=b.w,h=b.hand.field,width=Math.max(h*.66,w*.52)
  c.save()
  if(flip){c.translate(0,b.h);c.scale(1,-1)}
  c.globalAlpha=power*.49;c.fillStyle='#05051e';c.fillRect(0,0,w,b.h)
  c.save()
  c.lineWidth=1.05
  for(let i=0;i<(b.phone?64:132);i++){
    const y=((noise(i+9)+ms*(.0007+.0004*noise(i)))%1)*b.h
    const x=(noise(i+42)*(w+200)-y*.26+w)%(w+200)-60
    c.globalAlpha=power*(.12+.29*noise(i+14))
    c.strokeStyle='#a9cfff'
    c.beginPath();c.moveTo(x,y);c.lineTo(x-6,y+12+noise(i)*22);c.stroke()
  }
  c.restore()
  const shade=c.createLinearGradient(0,0,0,b.mid)
  shade.addColorStop(0,'#060e32dd');shade.addColorStop(1,'#04062300')
  c.globalAlpha=power;c.fillStyle=shade;c.fillRect(0,0,w,b.mid)
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
    const drift=(ms/1600-.5)*(i?1:-1)
    const x=w*(.025+j*.24)+drift*width*.26,y=h*(.071+i*.047+.021*Math.sin(j*4+i+ms*.002))
    const height=Math.min(width*.52,h*(i?.29:.39))
    c.globalAlpha=power*.67
    c.drawImage(art.clouds[(i+j)%2],x-width/2,y-height/2,width,height)
    if(!i){
      c.globalCompositeOperation='lighter'
      c.globalAlpha=(flicker*.65+hot*.45)*power*.72
      c.drawImage(art.flash,x-width*.4,y-height*.5,width*.8,height)
      c.globalCompositeOperation='source-over'
    }
  }
  if(flicker||age!==undefined&&age<340){
    const row=age===undefined?[]:targets
    const strength=age===undefined?flicker:hot+.13*(1-age/340)
    c.globalCompositeOperation='lighter'
    for(const part of network(hero,row,age===undefined?Math.floor(ms/90):age<100?52:53)){
      const dx=part.b.x-part.a.x,dy=part.b.y-part.a.y
      c.save();c.translate(part.a.x,part.a.y);c.rotate(Math.atan2(dy,dx))
      c.globalAlpha=clamp(strength*part.strength)
      const len=Math.hypot(dx,dy)
      c.drawImage(art.streak,0,-part.span/2,len,part.span)
      discharge(c,len,1,Math.min(3.4,part.span*.066),Math.round(part.a.x),ms,c.globalAlpha)
      c.restore()
    }
  }
  c.restore()
}
