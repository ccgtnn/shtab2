import {mix,smooth} from '../animation/summon.ts'
import type {Landing} from '../animation/landing.ts'
import {halo,face,ring} from './effects.ts'
import {noise,tau,type Pen,type Stage} from './stage.ts'

function fractures(c:Pen,u:number){
  c.save()
  for(let i=0;i<9;i++){
    c.rotate(tau/9)
    const end=(2.1+noise(i)*1.3)*Math.min(1,u*5)
    if(end<=.8)continue
    c.beginPath();c.moveTo(.74,0)
    for(let j=1;j<=5;j++){
      const x=.74+(end-.74)*j/5,y=(noise(i*7+j)-.5)*.4
      c.lineTo(x,y)
      if(j===3){c.lineTo(x+.29,y+.3);c.moveTo(x,y)}
    }
    c.lineWidth=.082;c.strokeStyle='#1a0d0b';c.stroke()
    c.lineWidth=.023;c.strokeStyle='#ffc268';c.stroke()
  }
  c.restore()
}

function debris(c:Pen,{mass,u}:Landing){
  c.save()
  c.globalAlpha*=1-u*u
  if(mass===3)fractures(c,u)
  if(mass>=2){
    c.save()
    ring(c,.82+(.67+mass*.19)*Math.sqrt(u),'#ffe0a6',.043*(1-u))
    c.restore()
  }
  for(let i=0;i<10+mass*8;i++){
    const angle=tau*(i+noise(i)*.5)/(10+mass*8)
    const travel=u*(2-u),v=noise(i+11)
    const distance=.8+travel*(.32+v*(.42+.26*mass))
    const x=Math.cos(angle)*distance,y=Math.sin(angle)*distance
    if(mass&&i%3!==0){
      halo(c,x,y,.11+u*(.26+v*.29),'#efbd87',.38*(1-u))
    }else{
      c.save();c.translate(x,y);c.rotate(angle-Math.PI/2)
      c.fillStyle=i%3?'#ffb34e':'#fff0b6'
      c.fillRect(-.02,0,.04,(.1+v*.22)*(1-u))
      c.restore()
    }
  }
  c.restore()
}


export function weightedArrival(stage:Omit<Stage,'fx'>,frame:Landing,disc?:()=>void){
  const {c,a,t,art}=stage,{x,y,r}=a.unit.pose
  const {scale,spin,tilt,shadow}=frame
  const fly=smooth(t/.28),turn=smooth((t-.1)/.19)
  const dx=(a.from.x-x)*(1-fly),dy=(a.from.y-y)*(1-fly)
  c.save()
  c.scale(r,r)
  c.globalAlpha*=fly
  // A soft cast shadow resolves to a close contact rim as the disc descends.
  const penumbra=.065+.49*shadow
  const shade=c.createRadialGradient(0,0,.76,0,0,.84+penumbra)
  shade.addColorStop(0,'#02010aed');shade.addColorStop(1,'#02010a00')
  c.save();c.translate(.15*shadow,.26*shadow)
  c.globalAlpha*=1-.42*shadow
  c.fillStyle=shade;c.fillRect(-2,-2,4,4)
  c.restore()
  if(frame.u)debris(c,frame)
  c.restore()

  c.save();c.translate(dx,dy)
  if(turn<1){
    c.save()
    const w=mix(a.from.width,1.7*r*scale,fly)
    c.rotate(a.from.angle*(1-fly)+spin*fly)
    c.globalAlpha*=1-turn
    c.drawImage(art.full,-w/2,-w*.76,w,w*1.52)
    c.restore()
  }
  if(turn>0){
    c.globalAlpha*=turn
    const k=r/173*scale
    c.rotate(spin)
    c.scale(k,k*Math.cos(tilt))
    // Expose the brass edge only while the token is tilted.
    const depth=24*Math.tan(tilt)
    if(Math.abs(depth)>.25){
      const brass=c.createLinearGradient(-136,0,136,0)
      for(const [at,tint] of [[0,'#261522'],[.26,'#efbf72'],[.42,'#815334'],[.82,'#392632'],[1,'#ae8550']] as const)
        brass.addColorStop(at,tint)
      c.fillStyle=brass
      c.beginPath();c.arc(0,depth,136,0,tau);c.fill()
    }
    if(disc)disc()
    else face(c,art.image,136,art.color)
  }
  c.restore()
}
