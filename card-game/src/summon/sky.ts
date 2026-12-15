import {face,halo} from './effects'
import {fade,ingress,noise,pulse,tau,wave,type Stage} from './stage'
import {impact} from '../animation/summon'

export function sky(s:Stage){
  const {c,a,t,art,strength}=s,{y,r}=a.unit.pose
  const hit=impact.D,u=(t-hit)/(1-hit)
  const fall=fade(t,.18,.3)*Math.min(1,Math.max(0,(t-.22)/(hit-.22)))**3
  const beam=fade(t,.05,.27)*(1-fade(t,hit,.77))
  c.save()
  c.translate(-r*1.8*(1-fall),r*.58)
  c.scale(1,.32)
  halo(c,0,0,r*(.65+fall*1.38),'#000000',beam)
  c.restore()
  const span=r*(.08+1.44*fade(t,.32,.57))
  c.save()
  c.globalAlpha=Math.min(1,beam*strength)
  const column=c.createLinearGradient(-span,0,span,0)
  for(const [at,color] of [[0,'#ffbd4800'],[.38,'#ffda7c'],[.5,'#fffef1'],[.62,'#ffe496'],[1,'#ffbd4800']] as const)
    column.addColorStop(at,color)
  c.fillStyle=column
  c.fillRect(-span,-y-25,span*2,y+25)
  for(let i=0;i<24;i++){
    c.fillStyle='#fff7c9'
    c.fillRect((noise(i)-.5)*span*2,-y*((noise(i+32)+3*(1-t))%1),1,r*noise(i+1))
  }
  c.restore()
  ingress(s,'#ffcf69')
  if(u>=0){
    const spread=fade(u,0,.32)
    c.save()
    c.scale(1,.62)
    c.globalAlpha=(1-fade(u,.52,1))*Math.min(1,strength)
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      c.beginPath()
      c.moveTo(0,0)
      for(let j=1;j<=6;j++)c.lineTo(j*r*.57*spread*(.7+noise(i)*.6),r*(noise(i*8+j)-.5)*.54)
      c.lineWidth=r*.1
      c.strokeStyle='#210f12'
      c.stroke()
      c.lineWidth=1.3
      c.strokeStyle='#ffb54a'
      c.stroke()
    }
    wave(c,r,u,'#ffdc93',strength)
    c.restore()
  }
  if(t>.22){
    const bounce=u>0?Math.sin(u*Math.PI*2)*Math.max(0,1-u*1.8):0
    c.save()
    c.translate(0,-(y+r)*(1-fall)-r*bounce*.53)
    face(c,art.image,r*(1.19-.29*fall),'#ffdfa1',1-.16*pulse(t,hit,.024))
    c.restore()
  }
  if(u<0)return
  halo(c,0,0,r*2.8,'#fff0a4',strength*(1-fade(u,0,.23)))
  for(let i=0;i<58*strength;i++){
    const angle=i*2.4,d=r*(.48+(1.3+2*noise(i))*Math.sqrt(u))
    const x=d*Math.cos(angle),z=d*.42*Math.sin(angle)+r*.55
    if(i%2)halo(c,x,z-r*u,r*(.2+.78*u),'#d3a377',.54*(1-u))
    else{
      c.save()
      c.translate(x,z-4*r*u*(1-u)*(.5+noise(70+i)*1.6))
      c.rotate(i+u*13)
      c.globalAlpha=1-u**3
      c.fillStyle=i%4?'#806353':'#392930'
      const b=r*(.04+.11*noise(i))
      c.fillRect(-b,-b,b*2,b*1.6)
      c.fillStyle='#ffd99d'
      c.fillRect(-b,-b,b*2,b*.35)
      c.restore()
    }
  }
}
