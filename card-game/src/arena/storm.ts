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
  const hero=match.field.points[match.arena.enemyHero]
  const w=b.w,h=b.hand.field,width=Math.max(h*.66,w*.52)
  c.save()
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
    const row=age===undefined?[]:b.sides[0].row
    const strength=age===undefined?flicker:hot+.13*(1-age/340)
    c.globalCompositeOperation='lighter'
    for(const part of network(hero,row,age===undefined?Math.floor(ms/90):age<100?52:53)){
      const dx=part.b.x-part.a.x,dy=part.b.y-part.a.y
      c.save();c.translate(part.a.x,part.a.y);c.rotate(Math.atan2(dy,dx))
      c.globalAlpha=clamp(strength*part.strength)
      c.drawImage(art.streak,0,-part.span/2,Math.hypot(dx,dy),part.span)
      c.restore()
    }
  }
  c.restore()
}

export function stormCards(clouds:HTMLCanvasElement[],streak:HTMLImageElement,orb:HTMLImageElement,ring:HTMLImageElement,flash:HTMLImageElement){
  const illustrations:Partial<Record<'bolt'|'tempest'|'judgment',HTMLCanvasElement>>={}
  for(const kind of ['bolt','judgment','tempest'] as const){
    const plate=document.createElement('canvas')
    plate.width=plate.height=512
    const c=plate.getContext('2d')!
    c.fillStyle=kind==='judgment'?'#230d39':'#081431';c.fillRect(0,0,512,512)
    if(kind==='tempest')c.drawImage(clouds[0],-140,-80,790,420)
    c.globalCompositeOperation='lighter'
    if(kind==='bolt')c.drawImage(flash,92,101,340,340)
    if(kind==='judgment'){
      c.drawImage(ring,6,-50,500,500)
      c.drawImage(orb,80,25,350,350)
    }
    for(const tilt of kind==='tempest'?[-.53,0,.53]:[kind==='bolt'?.55:0]){
      c.save();c.translate(kind==='bolt'?401:256,kind==='tempest'?140:kind==='bolt'?20:190)
      c.rotate(Math.PI/2+tilt)
      c.drawImage(streak,-35,-120,kind==='bolt'?620:390,240)
      c.restore()
    }
    illustrations[kind]=plate
  }
  return illustrations
}
