import {iceFront} from '../animation/spellAtmosphere.ts'
import {frostTail,type Cast} from '../animation/frost.ts'
import {noise,tau,type Pen} from '../summon/stage.ts'
import {mist,spear,unit} from './frostArt.ts'
import type {Circle} from './aim.ts'

// Grow fractured ice from the launch point towards the actual staggered slots.
export function iceShelf(c:Pen,s:Cast,points:Circle[]){
  const a=typeof s.from==='number'?points[s.from]:s.from
  const u=s.elapsed/s.flightMs,age=s.elapsed-s.flightMs
  if(u<.18||age>=frostTail||!s.intensity)return
  c.save()
  c.globalAlpha*=unit(s.intensity/100)*unit(1-age/frostTail)
  for(const [i,id] of s.targets.entries()){
    const b=points[id],r=b.r,front=iceFront(a,b,u)
    c.save()
    const dx=front.x-a.x,dy=front.y-a.y,d=Math.hypot(dx,dy)
    if(d<1){c.restore();continue}
    c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
    const sheet=c.createLinearGradient(0,0,d,0)
    sheet.addColorStop(0,'#09298e00');sheet.addColorStop(.68,'#376eed80')
    sheet.addColorStop(1,'#94faffca')
    c.fillStyle=sheet;c.beginPath();c.moveTo(0,0)
    c.lineTo(d,r*.87);c.lineTo(d,-r*.87);c.fill()
    for(let j=0;j<8;j++){
      const k=(j+1)/9,w=r*k*(.46+noise(j+i)*.42)
      c.beginPath();c.moveTo(k*d,-w);c.lineTo(k*d+w*.48,-.13*w)
      c.lineTo(k*d-w*.3,w);c.lineTo(k*d+w*.63,w*.1)
      c.fillStyle=j%2?'#c5fcff5c':'#09165b42';c.fill()
      c.lineWidth=.8;c.strokeStyle='#cfffff65';c.stroke()
    }
    c.restore()
    if(age<0)continue
    const grow=unit(age/115),drift=age/frostTail
    for(let j=0;j<10*s.density/100;j++){
      const angle=j*2.4+i,depth=noise(j*19+i)
      const radius=r*(.97+depth*.33+drift*.34)
      const x=b.x+Math.sin(angle)*radius,y=b.y-Math.cos(angle)*radius
      spear(c,x,y,angle,r*grow*(.14+.36*depth),r*.116*grow)
    }
    mist(c,i,b.x+Math.sin(i*tau*.23)*r*drift,b.y-r*.24,r*4.3,r*2.8,.6)
  }
  c.restore()
}
