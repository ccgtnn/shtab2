import {iceFront} from '../animation/spellAtmosphere.ts'
import {frostTail,type Cast} from '../animation/frost.ts'
import {noise,tau,type Pen} from '../summon/stage.ts'
import {mist,sigil,unit} from './frostArt.ts'
import type {Circle} from './aim.ts'

// A turbulent bank of snow travels beyond the row, with a loose wake of flakes.
export function squall(c:Pen,s:Cast,a:Circle,row:Circle[],behind:boolean){
  const age=s.elapsed-s.flightMs
  const t=age<0?s.elapsed/s.flightMs:1+age/770
  const p=unit((t-.13)/.87),tail=unit(age/frostTail)
  if(!p||tail===1||!s.intensity)return
  const left=Math.min(...row.map(b=>b.x-b.r)),right=Math.max(...row.map(b=>b.x+b.r))
  const r=row[0].r,span=(right-left)/2
  const b={x:(left+right)/2,y:row.reduce((y,q)=>y+q.y,0)/row.length,r}
  const front=iceFront(a,b,t),dir=b.y>a.y?1:-1
  const width=r*.45+span*Math.sin(p*Math.PI/2)+r*tail
  const depth=r*(.65+.63*p+.55*tail)
  c.save()
  c.translate(front.x,front.y);c.scale(1,-dir)
  c.globalAlpha*=unit(s.intensity/100)*unit(p*5)*(1-tail**1.65)
  const alpha=c.globalAlpha,phase=s.elapsed*.006
  const count=Math.ceil(span/r*4)+6
  for(let i=0;i<count;i++){
    const seed=i+(behind?91:37),k=2*(i+.5)/count-1
    const roll=phase+noise(seed)*tau
    const x=width*k+r*(.31*Math.sin(roll)+tail*.67)
    const y=depth*(noise(seed+10)*1.5-.83+.36*Math.cos(roll)+k*k*.55-.25*k)
    c.save();c.translate(x,y);c.rotate(.34*Math.sin(roll*.7)-.22)
    const size=1+noise(seed+52)
    mist(c,seed,0,0,r*size*2.15,depth*size*1.55,behind?.76:.34)
    c.restore()
  }
  if(!behind){
    c.lineCap='round'
    for(let i=0;i<(80+span/r*56)*s.density/100;i++){
      const k=noise(i+23)*2-1,z=noise(i+217)
      const v=(s.elapsed*(.00087+.00138*z)+noise(i+59))%1
      const spin=phase*.72+noise(i+88)*tau+v*2.4
      const x=k*width+r*(.38*Math.sin(spin)+.65*(v-.45))
      const y=depth*(1.85-3.7*v+.44*Math.cos(spin)+.5*k*k-.32*k)
      c.globalAlpha=alpha*Math.sin(Math.PI*v)*(.36+.64*z)
      if(i%31===0&&z>.4){
        sigil(c,x,y,r*(.055+.087*z),spin)
        continue
      }
      const length=r*(.025+.23*z**3)
      c.strokeStyle=i%4?'#f2ffff':'#8eeaff'
      c.lineWidth=.65+z*r*.032
      c.beginPath();c.moveTo(x,y)
      c.lineTo(x-length*(.32+.55*Math.cos(spin)),y+length);c.stroke()
    }
  }
  c.restore()
}
