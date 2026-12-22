import {meteorFrame} from '../animation/spellAtmosphere.ts'
import type {Shot} from '../animation/fire.ts'
import type {Circle} from '../scene/aim.ts'
import {noise,tau} from '../summon/stage.ts'
import {haze,type Pen} from './spellLight.ts'

// The ground stays under the actors. Only airborne fragments cross the rim.
export function meteorGround(c:Pen,s:Shot,b:Circle){
  const {u,approach,shade,fade,blast,radius}=meteorFrame(s.charge,s.hit?.elapsed??0,s.age)
  c.save();c.translate(b.x,b.y);c.scale(b.r,b.r)
  haze(c,0,0,5.4,'#090209',shade*.93)
  haze(c,0,0,1.15+2*approach,'#ff520d',approach**3*.8*fade)
  if(s.impact){
    c.scale(1,.78)
    c.globalAlpha=fade
    const d=1+radius*3.3
    const wave=c.createRadialGradient(0,0,d*.58,0,0,d)
    wave.addColorStop(0,'#ff430000');wave.addColorStop(.67,'#ff580042')
    wave.addColorStop(.93,'#ffca6cb0');wave.addColorStop(1,'#ff693400')
    c.fillStyle=wave;c.fillRect(-d,-d,2*d,2*d)
    c.lineJoin='round'
    for(let i=0;i<15;i++){
      c.rotate(tau/15)
      const reach=(1+noise(i)*2.3)*Math.min(1,u*8)
      c.beginPath();c.moveTo(0,0)
      for(let j=1;j<7;j++){
        const x=j/6*reach,y=(noise(i*17+j)-.5)*.43
        c.lineTo(x,y)
        if(j===4){c.lineTo(x+.28,y+.39);c.moveTo(x,y)}
      }
      c.lineWidth=.105;c.strokeStyle='#260e10';c.stroke()
      c.lineWidth=.032;c.strokeStyle='#ff7020';c.stroke()
    }
    c.globalCompositeOperation='lighter'
    haze(c,0,0,4.5,'#ff8028',blast)
  }
  c.restore()
}

export function meteorDebris(c:Pen,s:Shot,b:Circle){
  const {u,fade}=meteorFrame(s.charge,s.hit?.elapsed??0,s.age)
  c.save()
  if(s.impact){
    c.translate(b.x,b.y);c.scale(b.r,b.r)
    for(let i=0;i<38;i++){
      const a=i*2.4,k=noise(i+3),p=Math.min(1,u*(1.12+noise(i+9)))
      if(p>=1)continue
      const d=.67+(1.5+2.45*k)*p
      const x=Math.cos(a)*d,y=Math.sin(a)*d*.72-4*p*(1-p)*(.4+noise(i)*1.5)
      c.save();c.translate(x,y);c.rotate(i+7*p)
      const r=.05+.11*noise(i+80)
      c.globalAlpha=1-p*p
      haze(c,0,0,r*2.8,'#ff5509',.95)
      c.fillStyle=i%3?'#ffb237':'#361616'
      c.beginPath();c.moveTo(-r,-r*.55);c.lineTo(r*.26,-r)
      c.lineTo(r,r*.82);c.lineTo(-r*.45,r*.52);c.fill()
      c.fillStyle='#fff1a4';c.fillRect(-r,-r*.55,r,.024)
      c.restore()
    }
  }else if(s.hit){
    c.globalCompositeOperation='lighter'
    const {x,y,r}=s.head
    haze(c,x,y,r*2.7,'#ff4a0c',.73)
    for(let i=0;i<30;i++){
      const p=(s.hit.elapsed/360+noise(i))%1
      const q=s.trail[Math.floor((1-p*.7)*(s.trail.length-1))]
      if(!q)continue
      const a=i*2.4,d=r*(.6+p*noise(i+7)*1.65)
      c.fillStyle=i%2?'#ff7634':'#ffeca1';c.globalAlpha=fade*(1-p)
      c.fillRect(q.x+Math.cos(a)*d,q.y+Math.sin(a)*d,1.8,2+r*.11*(1-p))
    }
  }
  c.restore()
}
