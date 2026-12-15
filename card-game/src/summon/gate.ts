import {impact} from '../animation/summon'
import {face,halo} from './effects'
import {fade,ingress,noise,tau,wave,type Stage} from './stage'

export function gate(s:Stage){
  const {a,t,c,strength,art}=s,r=a.unit.pose.r
  const hit=impact.E,u=(t-hit)/(1-hit)
  const open=fade(t,.04,.32)*(1-fade(t,hit-.1,hit))
  const radius=1.86*r*open
  if(open>0){
    halo(c,0,0,2*radius,'#792eff',strength)
    c.save()
    c.scale(.88,1)
    c.beginPath()
    c.arc(0,0,radius,0,tau)
    c.fillStyle='#05000e'
    c.fill()
    c.shadowBlur=10
    c.shadowColor='#a035ff'
    for(let i=0;i<5;i++){
      c.save()
      c.rotate(t*(i%2?1:-1)*(3+i)+i)
      c.strokeStyle=['#e1acff','#7538ff','#d349ff','#8c41ff','#faf1ff'][i]
      c.lineWidth=i===0?3:1.4
      for(let j=0;j<6;j++){
        c.beginPath()
        c.arc(0,0,radius*(1.12-i*.104),j*tau/6,j*tau/6+.56+noise(i+j)*.47)
        c.stroke()
      }
      c.restore()
    }
    c.restore()
    c.save()
    c.globalAlpha=open
    for(let i=0;i<86*strength;i++){
      const f=(t*1.7+noise(i))%1,angle=i*2.4+f*f*8
      const d=r*(.1+3.35*(1-f)**2)
      c.strokeStyle=i%3?'#cf82ff':'#fff6ff'
      c.lineWidth=r*.04*Math.sin(Math.PI*f)
      c.beginPath()
      c.arc(0,0,d,angle,angle+.025+f*.23)
      c.stroke()
    }
    c.restore()
  }
  ingress(s,'#b14fff')
  if(t>.23){
    const z=fade(t,.23,hit+.015)
    c.save()
    c.globalAlpha=z
    c.rotate(-.57*(1-z))
    face(c,art.image,r*(.08+.82*z+.2*Math.sin(z*Math.PI)**2),'#e2a3ff')
    c.restore()
  }
  if(u>=0){
    halo(c,0,0,2*r,'#ebafff',strength*(1-fade(u,0,.26)))
    wave(c,r,u,'#be56ff',strength)
    wave(c,r,u-.1,'#fff2ff',strength*.48)
  }
}
