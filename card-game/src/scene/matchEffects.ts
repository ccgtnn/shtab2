import type {Pose,Variants} from '../animation/heroMatch.ts'
import type {Style} from '../animation/reaction.ts'
import {fade,pulse,tau,wave,type Pen} from '../summon/stage.ts'
import {halo,ring} from '../summon/effects.ts'
import {gold,metal} from './statPaint.ts'
import {dust,flakes,crownLayout,crownPiece} from './matchGeometry.ts'
import {deathEffect,type Fragments} from './matchDeath.ts'

type Options=Variants & {matchPower:number,matchShake:number,matchParticles:number}
type Art={live:HTMLCanvasElement,base:HTMLCanvasElement,fragments:()=>Fragments}

function layer(c:Pen,image:HTMLCanvasElement,opacity:number){
  if(opacity<=0)return
  c.save()
  c.globalAlpha*=opacity
  c.drawImage(image,-224,-224,448,448)
  c.restore()
}

function motes(c:Pen,count:number,t:number,color:string,power:number,inward=false){
  c.save()
  c.globalCompositeOperation='lighter'
  for(let i=0;i<count;i++){
    const d=dust[i],a=d.angle
    const u=fade(t,d.seed*.36,.63+d.seed*.37)
    if(u===0||u===1)continue
    const r=(1-u)*206+u*115*Math.sqrt(d.depth)
    const x=inward?Math.cos(a+u)*r:Math.cos(a)*159+13*Math.sin(6*u+a)
    const y=inward?Math.sin(a+u)*r:176-376*u
    c.globalAlpha=power*Math.sin(Math.PI*u)
    c.fillStyle=i%4?color:'#fffce0'
    c.fillRect(x,y,d.size,d.size*(inward?1:1+d.seed*2))
  }
  c.restore()
}
function rift(c:Pen,t:number,power:number){
  const open=fade(t,0,.34)*(1-fade(t,.58,.96))
  if(!open)return
  c.save()
  c.scale(open,.7+.3*open)
  c.globalAlpha=power
  halo(c,0,0,216,'#643dff',1)
  c.fillStyle='#0b0825'
  ring(c,155,'#bba7ff',3)
  c.fill()
  c.rotate(3*t)
  for(let i=0;i<16;i++){
    c.rotate(tau/16)
    c.strokeStyle=i%2?'#65f9ff':'#bf83ff'
    c.lineWidth=1+i%3
    c.beginPath()
    c.moveTo(4,4)
    c.bezierCurveTo(50,15,186,-100,155,35*Math.sin(t*16+i))
    c.stroke()
  }
  c.restore()
}
function column(c:Pen,t:number,power:number){
  c.save()
  c.globalAlpha=power*fade(t,0,.21)*(1-fade(t,.55,1))
  const g=c.createLinearGradient(0,-224,0,170)
  g.addColorStop(0,'#fff4b500')
  g.addColorStop(.32,'#fff1b3')
  g.addColorStop(1,'#ffc77100')
  c.fillStyle=g
  for(let i=0;i<12;i++){
    const d=dust[i]
    const x=(d.depth-.5)*210+Math.sin(i+t*9)*15
    c.fillRect(x,-224,2+20*d.seed,394)
  }
  c.restore()
}
function entrance(c:Pen,art:Art,kind:Style,t:number,power:number,count:number){
  const portal=kind==='B',fall=kind==='C'
  const color=portal?'#84eaff':fall?'#ffdb86':'#83ffea'
  if(portal)rift(c,t,power)
  if(fall)column(c,t,power)
  const arrival=fade(t,.18,.68)
  const scale=portal?.16+.84*arrival:1
  c.save()
  c.translate(0,fall?-182*(1-arrival):0)
  c.scale(scale,scale)
  if(kind==='A'&&t<.73){
    const k=art.base.width/448
    c.save()
    c.beginPath()
    c.arc(0,-8,120,0,tau)
    c.clip()
    for(const tile of flakes){
      const {x,y,seed}=tile
      const u=fade(t,.03+seed*.38,.22+seed*.38)
      if(!u)continue
      c.globalAlpha=u
      c.drawImage(art.base,(224+x)*k,(224+y)*k,16*k,16*k,x,y,16,16)
      if(u<1){
        c.globalAlpha=power*Math.sin(Math.PI*u)
        c.fillStyle=color
        c.fillRect(x,y,16,16)
      }
    }
    c.restore()
  }
  const stats=fade(t,.67,.91)
  if(stats<1)layer(c,art.base,(1-stats)*(kind==='A'?fade(t,.48,.73):arrival))
  layer(c,art.live,stats)
  c.restore()
  const peak=fall?.68:.8
  halo(c,0,-8,190,color,pulse(t,peak,.064)*power*.7)
  wave(c,52,fade(t,peak,1),color,power)
  motes(c,count,t,color,power,kind==='A')
}

function crown(c:Pen,t:number,power:number){
  const {origin,show}=crownLayout(t,power)
  if(!show)return
  c.save()
  c.translate(0,origin)
  c.globalAlpha=power*show
  halo(c,0,0,98,'#ffba38',.55)
  const rim=metal(c,27,gold)
  for(let i=-2;i<=2;i++){
    const {x,y,scale,angle,height:h}=crownPiece(i,t)
    c.save()
    c.translate(x,y)
    c.scale(scale,scale)
    c.rotate(angle)
    c.beginPath()
    c.moveTo(-14,14)
    c.lineTo(-16,-9)
    c.lineTo(-7,-3)
    c.lineTo(0,-h)
    c.lineTo(7,-3)
    c.lineTo(16,-9)
    c.lineTo(14,14)
    c.closePath()
    c.fillStyle=rim
    c.fill()
    c.strokeStyle='#fff2b1'
    c.lineWidth=1.6
    c.stroke()
    c.beginPath()
    c.moveTo(0,-16)
    c.lineTo(6,-4)
    c.lineTo(0,7)
    c.lineTo(-6,-4)
    c.closePath()
    c.fillStyle=i?'#34f3ff':'#ed355e'
    c.fill()
    c.stroke()
    halo(c,0,-h,10,'#fffcce',.95)
    c.restore()
  }
  c.restore()
}
function triumph(c:Pen,art:Art,kind:Style,t:number,power:number,count:number){
  const energy=kind==='B',color=energy?'#6dffef':'#ffcb59'
  const strength=power*fade(t,0,.2)*(1-fade(t,.68,1))
  c.save()
  if(kind==='C'){
    const {y,scale}=crownLayout(t,power)
    c.translate(0,y)
    c.scale(scale,scale)
  }
  halo(c,0,0,224,color,strength)
  c.save()
  c.globalAlpha=strength
  c.rotate(t*.6)
  if(kind==='A')for(let i=0;i<26;i++){
    c.rotate(tau/26)
    c.beginPath()
    c.moveTo(98,-13)
    c.lineTo(168+dust[i].depth*53,0)
    c.lineTo(98,13)
    c.fillStyle=i%2?'#ffe58e':'#f49930'
    c.fill()
  }
  c.shadowBlur=28
  c.shadowColor=color
  ring(c,144,color,10)
  c.restore()
  if(energy)for(const start of [.09,.28,.47])wave(c,58,fade(t,start,start+.48),color,power)
  layer(c,art.live,1)
  if(energy)halo(c,0,-8,199,color,power*.68*pulse(t,.33,.043))
  motes(c,count,t,color,strength)
  c.restore()
  if(kind==='C')crown(c,t,power)
}
export function paintMoment(c:Pen,art:Art,{effect,t}:Pose,s:Options){
  if(effect==='gone')return
  if(effect==='idle'){layer(c,art.live,1);return}
  const kind=s[effect],power=s.matchPower/100,count=Math.min(dust.length,s.matchParticles)
  const peak=effect==='death'?.05:effect==='victory'?.33:kind==='C'?.68:.8
  const shake=s.matchShake*.12*pulse(t,peak,.073)
  c.save()
  c.translate(shake*Math.sin(t*137),shake*Math.cos(t*103))
  if(effect==='entrance')entrance(c,art,kind,t,power,count)
  if(effect==='death')deathEffect(c,art,kind,t,power,count)
  if(effect==='victory')triumph(c,art,kind,t,power,count)
  c.restore()
}
