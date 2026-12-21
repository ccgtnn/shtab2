import type {Landing} from '../animation/landing.ts'
import {halo,morphCard,ring} from './effects.ts'
import {noise,tau,type Pen,type Stage} from './stage.ts'

function fractures(c:Pen,u:number){
  c.save()
  c.scale(1,.52)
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
    c.save();c.scale(1,.34)
    ring(c,.6+(1.35+mass*.4)*Math.sqrt(u),'#ffe0a6',.087*(1-u))
    c.restore()
  }
  for(let i=0;i<10+mass*8;i++){
    const sign=i%2?1:-1,v=noise(i+11),travel=u*(2-u)
    const x=sign*(.55+travel*(.46+v*(.72+.44*mass)))
    const y=(noise(i+41)-.5)*.48-Math.sin(Math.PI*u)*(.12+noise(i+4)*.63)
    if(mass&&i%3!==0){
      halo(c,x,y,.14+u*(.36+v*.37),'#efbd87',.5*(1-u))
    }else{
      c.save();c.translate(x,y);c.rotate(sign*(1.6+v+u*.8))
      c.fillStyle=i%3?'#ffb34e':'#fff0b6'
      c.fillRect(-.02,0,.04,(.1+v*.22)*(1-u))
      c.restore()
    }
  }
  c.restore()
}

export function weightedArrival(stage:Omit<Stage,'fx'>,frame:Landing){
  const {c,a}=stage,r=a.unit.pose.r
  c.save()
  c.scale(r,r);c.translate(0,.78);c.scale(1,.32)
  halo(c,0,0,1.47,'#090509',.8/(1+frame.lift))
  c.restore()
  morphCard(stage,-frame.lift,1.94+.1*frame.mass,frame.fall)
  if(!frame.u)return
  c.save();c.scale(r,r);c.translate(0,.78)
  debris(c,frame)
  c.restore()
}
