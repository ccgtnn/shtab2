import {impact} from '../animation/summon'
import {face,halo} from './effects'
import {fade,ingress,light,noise,pulse,tau,wave,type Pen,type Stage} from './stage'

function bolt(c:Pen,x:number,y:number,seed:number,width:number){
  const d=Math.hypot(x,y)
  c.save()
  c.rotate(Math.atan2(y,x))
  c.beginPath()
  c.moveTo(0,0)
  for(let i=1;i<=22;i++){
    const a=d*i/22,b=(noise(seed+i)-.5)*d*.13*Math.sin(Math.PI*i/22)
    c.lineTo(a,b)
    if(i%4===2){
      const side=noise(seed+i*7)>.5?1:-1
      for(let j=1;j<=5;j++)c.lineTo(a-d*j*.026,b+d*(j*.034+noise(seed+i+j)*.05)*side)
      c.moveTo(a,b)
    }
  }
  c.shadowBlur=12
  c.shadowColor='#507bff'
  c.lineWidth=width*3.6
  c.strokeStyle='#4d7bffa0'
  c.stroke()
  c.lineWidth=width
  c.strokeStyle='#edffff'
  c.stroke()
  c.restore()
}

export function storm(s:Stage){
  const {a,c,t,strength,fx,art}=s,{y,r}=a.unit.pose
  const hit=impact.M,u=(t-hit)/(1-hit)
  const seed=Math.floor(t*36)*161
  const flare=pulse(t,.32,.065)+pulse(t,hit,.048)
  const air=fade(t,.05,.25)*(1-fade(t,.7,.84))
  ingress(s,'#57bfff')
  if(air>0){
    for(let i=0;i<6;i++){
      const angle=i*tau/6+t*3
      light(c,fx.streak,Math.cos(angle)*r*1.7,Math.sin(angle)*r*1.7,r*2,r*.75,
        strength*air*noise(i+seed),angle+.74)
    }
  }
  if(flare>.01){
    c.save()
    c.globalAlpha=Math.min(1,flare*strength)
    for(let i=-1;i<=1;i++)bolt(c,i*r*3.6,-y-16,seed+i*37,1.2+flare*2)
    c.restore()
  }
  if(t>=.29){
    const grow=fade(t,.29,.46),shell=grow*(1-fade(t,hit,hit+.08))
    const size=r*(3.86+.22*Math.sin(t*48))
    light(c,fx.orb,0,0,size,size,shell*strength,t*2)
    c.save()
    c.globalAlpha=grow
    face(c,art.image,r*(.32+.58*grow),'#9fdaff')
    c.restore()
    light(c,fx.ring,0,0,size,size,shell*strength,-t*3)
    light(c,fx.flash,0,0,r*5,r*5,flare*strength)
  }
  if(u<0)return
  const d=r*(2.4+7*Math.sqrt(u))
  light(c,fx.ring,0,0,d,d,(1-u)*strength,t*2)
  wave(c,r,u,'#71baff',strength)
  for(let i=0;i<4;i++){
    const angle=i*tau/4+u*6
    light(c,fx.streak,r*.91*Math.cos(angle),r*.91*Math.sin(angle),r*1.16,r*.72,
      strength*(1-u)*(1+noise(seed+i)),angle+Math.PI/2)
  }
  halo(c,0,0,r*1.8,'#cbf6ff',flare*strength*.8)
}
