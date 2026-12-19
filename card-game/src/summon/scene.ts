import {chipArrival} from './chipArrival'
import type {Card} from '../domain/cards'
import {impact,progress,type SummonTable,type Arrival} from '../animation/summon'
import {face,halo,ring} from './effects'
import type {prepare} from './art'

import {intro,raised} from './legend'
import {materialize} from './materialize'
import {heavy} from './heavy'
import {rift} from './rift'
import {sky} from './sky'
import {gate} from './gate'
import {rebirth} from './rebirth'
import {storm} from './storm'
import {fade,type Pen} from './stage'

export const animations={A:materialize,B:heavy,C:rift,D:sky,E:gate,F:rebirth,M:storm,G:chipArrival}
function badge(c:Pen,x:number,y:number,r:number,n:number,color:string){
  c.save()
  c.translate(x,y)
  const size=Math.max(8,r*.29)
  ring(c,size,'#ffdfa2',1.3)
  c.fillStyle=color
  c.fill()
  c.fillStyle='#fff8df'
  c.font='bold '+size*1.47+'px Georgia'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText(String(n),0,0)
  c.restore()
}
function stats(c:Pen,r:number,card:Card){
  if(card.kind!=='creature')return
  badge(c,-r*.68,r*.74,r,card.attack,'#794615')
  badge(c,r*.68,r*.74,r,card.health,'#9f233f')
}

function sigil(c:Pen,r:number,phase:number,color:string){
  c.save()
  c.globalAlpha=.55
  ring(c,r,color,1.5)
  ring(c,r*.88,color)
  c.rotate(phase)
  for(let i=0;i<32;i++){
    c.rotate(Math.PI/16)
    c.fillStyle=color
    c.fillRect(-.7,-r,1.4,r*(i%4 ? .05:.12))
    if(!(i%4)){
      c.save()
      c.translate(0,-r)
      c.rotate(Math.PI/4)
      c.fillRect(-3,-3,6,6)
      c.restore()
    }
  }
  c.restore()
}

export function draw(c:Pen,table:SummonTable,assets:Awaited<ReturnType<typeof prepare>>,
  clock:number,strength:number,shake:number,dark:number){
  const {w,h,field}=table.area
  const a=table.arrival
  const t=a?progress(a):0
  const at=a?impact[a.variant]:1
  const u=a?(t-at)/(1-at):-1
  const force=a?({A:0,B:1,C:0,D:1.65,E:.5,F:.42,M:.82,G:.65})[a.variant]:0
  const kick=u<0?0:force*(1-u)**2
  c.clearRect(0,0,w,h)
  c.save()
  c.translate(Math.sin(u*36)*kick*shake*5,Math.cos(u*43)*kick*shake*7)
  const cy=field*.44
  const radius=Math.min(w*.41,field*.34)
  c.save()
  c.translate(w/2,cy)
  c.globalAlpha=.21
  sigil(c,radius,0,'#caa673')
  ring(c,radius*.69,'#aa8b63')
  c.restore()
  drawGap(c,table,assets,clock)
  const hero=table.hero
  c.save()
  c.translate(hero.x,hero.y-hero.r*.08)
  halo(c,0,0,hero.r*1.6,'#8bd1e8',.34)
  sigil(c,hero.r*1.03,0,'#f5cb81')
  face(c,assets.hero,hero.r*.88,'#ffda97')
  badge(c,hero.r*.65,hero.r*.56,hero.r,30,'#9f233f')
  c.restore()
  for(const unit of table.units){
    if(a?.unit===unit)continue
    const {x,y,r}=unit.pose
    const art=assets.faces.get(unit.card)!
    const dx=a?x-a.unit.pose.x:0
    const recoil=kick*Math.sin(u*9)*Math.exp(-Math.abs(dx)/r*.38)*strength*r*.32
    c.save()
    c.translate(x+Math.sign(dx)*recoil,y-Math.abs(recoil))
    halo(c,0,0,r*1.34,art.color,.36)
    face(c,art.image,r*.9,art.color)
    stats(c,r*.9,unit.card)
    c.restore()
  }
  drawArrival(c,a,assets,w,h,field,strength,dark)
  c.restore()
  for(const [id,{pose:p,card}] of table.motion.views){
    if(table.floating?.id===id||!p.alpha)continue
    const art=assets.faces.get(card.card)!
    const width=Math.min(p.width,p.height*348/528)
    c.save()
    c.translate(p.x,p.y)
    c.globalAlpha=p.alpha
    c.drawImage(art.mini,-width/2,-p.height/2,width,p.height)
    c.restore()
  }
  drawCarry(c,table,assets)
}

type Assets=Pick<Awaited<ReturnType<typeof prepare>>,'faces'|'fx'>
type Preview=Pick<SummonTable,'drag'|'floating'> & {gap?:SummonTable['gap']}

export function drawGap(c:Pen,table:Preview,assets:{faces:Pick<Assets['faces'],'get'>},clock:number){
  const gap=table.gap
  if(gap&&table.drag){
    const color=assets.faces.get(table.drag.card)!.color
    c.save()
    c.translate(gap.x,gap.y)
    halo(c,0,0,gap.r*1.7,color,.45+.15*Math.sin(clock*5))
    sigil(c,gap.r,clock*.62,color)
    c.fillStyle='#ffffff'
    c.fillRect(-gap.r*.32,-1,gap.r*.64,2)
    c.fillRect(-1,-gap.r*.32,2,gap.r*.64)
    c.restore()
  }
}

export function drawArrival(c:Pen,a:Arrival|undefined,assets:Assets,w:number,h:number,field:number,strength:number,dark:number){
  const t=a?progress(a):0
  const at=a?impact[a.variant]:1
  if(a){
    const art=assets.faces.get(a.unit.card)!
    const {x,y,r}=a.unit.pose
    const veil=a.intro?fade(a.elapsed,-a.intro,-a.intro*.2)*(1-fade(t,0,.37)):0
    const local=a.variant==='E'||a.variant==='M'
    const shade=local?fade(t,0,.26)*(1-fade(t,at,.98)):0
    if(veil||shade){
      c.save()
      c.globalAlpha=dark*Math.max(veil*.82,shade)
      const dim=c.createRadialGradient(x,y,0,x,y,Math.max(w,field)*.85)
      dim.addColorStop(0,'#030018')
      dim.addColorStop(1,veil>shade?'#080516':'#02011730')
      c.fillStyle=dim
      c.fillRect(-32,-32,w+64,h+64)
      c.restore()
    }
    const from=a.intro?raised(a,w,field):a.from
    if(a.elapsed<0)intro(c,a,art,w,field,strength)
    else{
      c.save()
      c.translate(x,y)
      animations[a.variant]({c,a:{...a,from},t,art:a.intro?{...art,full:art.gold}:art,fx:assets.fx,strength})
      c.restore()
    }
    if(t>.82){
      c.save()
      c.translate(x,y)
      c.globalAlpha=(t-.82)/.18
      stats(c,r*.9,a.unit.card)
      c.restore()
    }
  }
}

export function drawCarry(c:Pen,table:Preview,assets:{faces:Pick<Assets['faces'],'get'>}){
  const f=table.floating
  if(f){
    c.save()
    c.translate(f.x,f.y)
    c.rotate(f.angle)
    c.shadowBlur=16
    c.shadowColor=assets.faces.get(f.card)!.color
    if(table.gap)c.globalAlpha=.75
    c.drawImage(assets.faces.get(f.card)!.full,-f.width/2,-f.height/2,f.width,f.height)
    c.restore()
  }
}
