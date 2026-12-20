import {kick} from '../animation/motion.ts'
import {particleCount} from '../animation/presets.ts'
import type {Frame} from '../animation/reaction.ts'
import {badges,type Stats,type Badge} from './statLayout.ts'
import {metal,steel} from './statPaint.ts'

type Context=CanvasRenderingContext2D
const tau=2*Math.PI
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
function circle(c:Context,x:number,y:number,r:number){
  c.beginPath()
  c.arc(x,y,r,0,tau)
}

// Express displacement in portrait radii, like the arena motion sample.
export function recoil(c:Context,f:Frame,r:number,shake:number){
  if(!f.damage||f.age<0)return
  const t=clamp(f.age/(f.params.recovery+f.params.stop))
  const back=kick(f,t)*r*shake/100
  c.translate(back*.5,back*.84)
  c.rotate(-back/r*.23)
}

function sparks(c:Context,n:number,r:number,age:number,color:string,arena=false){
  for(let i=0;i<particleCount(n);i++){
    const u=age/(260+37*(i%6))
    if(u>=1)continue
    const angle=arena?(i%2?1:-1)*(.58+((i*17)%23)/20)+1.1:i*2.4
    const d=r*(1.1+(i%5)*.34)*u*(2-u)
    c.save()
    c.translate(Math.cos(angle)*d,Math.sin(angle)*d+r*u*u*.76)
    c.rotate(angle)
    c.globalAlpha*=1-u
    c.fillStyle=i%3?color:'#fff4cd'
    if(arena){
      circle(c,0,0,(4+i%3)*(1-u))
      c.fill()
    }else c.fillRect(0,-1.6,-Math.min(d,(1-u)*r*.42),3.2)
    c.restore()
  }
}

// Draw before status icons and the stats layer.
export function reactionLight(c:Context,f:Frame,x:number,y:number,r:number,power:number,tint?:string){
  const {age,damage,hitStyle,params,before,after}=f
  if(age<0||age>850)return
  const heavy=hitStyle==='C',arena=hitStyle==='A'
  const guarded=damage&&before.hp===after.hp&&before.armor>0
  const color=tint??(guarded?'#c6ebff':damage?'#ff5248':
    (f.reaction==='heal'||f.reaction==='boost')?'#4affb4':f.reaction==='buff'?'#ff9a26':'#b0e4ff')
  c.save()
  c.translate(x,y)
  c.globalAlpha=power/100
  const t=clamp(age/750)
  if(!damage){
    const glow=c.createRadialGradient(0,0,r*.42,0,0,r*1.17)
    glow.addColorStop(0,'transparent')
    glow.addColorStop(.75,color)
    glow.addColorStop(1,'transparent')
    c.globalAlpha*=.72*Math.sin(t*Math.PI)
    c.fillStyle=glow
    circle(c,0,0,r*1.17)
    c.fill()
    c.fillStyle=color
    for(let i=0;i<24;i++){
      const u=(i*.618+t)%1
      circle(c,Math.sin(i*7.1+t)*r,(1-2*u)*r,(2+i%4)*Math.sin(u*Math.PI))
      c.fill()
    }
  }else{
    const flash=1-clamp(age/(heavy?165:96))
    c.save()
    c.globalAlpha*=heavy?.84*(1-clamp(age/270)):.7*(1-clamp(age/(arena?76:150)))**2
    c.fillStyle=heavy?'#19091b':color
    circle(c,0,0,r)
    c.fill()
    c.restore()
    if(!arena){
      const u=clamp(age/340)
      c.strokeStyle=color
      c.lineWidth=(heavy?14:7)*(1-u)+.1
      circle(c,0,0,r*(.15+1.22*u))
      c.stroke()
    }
    if(arena)c.translate(-.32*r,-.62*r)
    sparks(c,params.sparks,r*.64,age,color,arena)
    if(flash){
      c.globalAlpha*=flash
      c.fillStyle=color
      circle(c,0,0,r*(.8-.52*flash))
      c.fill()
      c.fillStyle='#fff9da'
      circle(c,0,0,r*(heavy?.53:.32)*flash)
      c.fill()
      c.rotate(-.46)
      for(let i=0;i<(heavy?4:1);i++){
        c.fillRect(-r*flash,-2*flash,2*r*flash,4*flash)
        c.rotate(Math.PI/4)
      }
    }
  }
  c.restore()
}

function shield(c:Context,b:Badge,f:Frame){
  const {w,h}=b
  const t=clamp(f.age/570)
  if(f.damage){
    sparks(c,20,w*.88,f.age,'#ffd47a')
    if(f.after.armor)return
    // Each metal shard starts at a sector of the old badge.
    c.fillStyle=metal(c,h,steel)
    c.strokeStyle='#364455'
    c.lineWidth=1.5
    for(let i=0;i<9;i++){
      c.save()
      const a=i*tau/9
      c.translate(Math.cos(a)*w*t*1.25,Math.sin(a)*h*t*1.45+h*t*t)
      c.rotate(a+t*(i%2?1:-1))
      c.scale(1-t*.9,1-t*.9)
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(w*.8,-h*.34)
      c.lineTo(w,h*.22)
      c.lineTo(w*.48,h*.25)
      c.closePath()
      c.fill()
      c.stroke()
      c.restore()
    }
  }else{
    c.fillStyle='#eefaff'
    for(let i=0;i<26;i++){
      const u=i/13%1,side=i<13?1:-1
      const x=side*w*(1-u*u),y=h*(1.78*u-.78)
      circle(c,x+Math.sin(i*7)*65*(1-t),y+Math.cos(i*7)*80*(1-t),3)
      c.fill()
    }
    c.rotate(.35)
    c.fillRect((2*t-1)*w,-h*.83,5,h*1.6)
  }
}

export function reactionBadges(c:Context,f:Frame,s:Stats,power:number,hpPosition?:{x:number,y:number},positions?:Badge[]){
  if(f.age<0||f.age>=950)return
  const {before,after,age}=f
  const t=clamp(age/570)
  const items=positions??badges({...s,armor:Math.max(before.armor,after.armor)})
  for(const b of items){
    if(before[b.kind]===after[b.kind]||t===1)continue
    const armor=b.kind==='armor'
    const ink=armor?'#c4ebff':b.kind==='attack'?'#ffb332':f.damage?'#ff3344':'#54ffae'
    const pos=b.kind==='hp'&&hpPosition?hpPosition:b
    c.save()
    c.translate(pos.x,pos.y)
    c.globalAlpha=power/100*(1-t)
    c.shadowColor=ink
    c.shadowBlur=15
    c.strokeStyle=ink
    c.lineWidth=5
    circle(c,0,0,b.h*(1+.21*Math.sin(Math.PI*t)))
    c.stroke()
    c.fillStyle=ink
    c.save()
    c.globalAlpha*=.46*(1-t)
    c.fill()
    c.restore()
    c.shadowBlur=0
    if(armor)shield(c,b,f)
    c.restore()
  }
  if(f.hideAmount)return
  const pop=clamp(age/125),u=age/950
  const k=1-.55*(1-pop)**3+.33*Math.sin(pop*Math.PI)
  const label=f.damage?'−'+(before.hp-after.hp+before.armor-after.armor):'+'+f.amount
  c.save()
  c.translate(0,-12-84*u*(2-u))
  c.scale(k,k)
  c.globalAlpha=clamp(3*(1-u))
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineJoin='round'
  c.font='bold 68px Georgia, serif'
  c.lineWidth=10
  c.strokeStyle='#100b19'
  c.strokeText(label,0,0)
  c.fillStyle=f.damage?'#fff3df':(f.reaction==='heal'||f.reaction==='boost')?'#7effb0':f.reaction==='buff'?'#ffd16c':'#c3efff'
  c.fillText(label,0,0)
  c.restore()
}
