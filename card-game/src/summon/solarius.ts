import type {SolarFrame} from '../animation/solarius.ts'
import {halo,ring} from './effects.ts'
import {noise,tau,type Pen} from './stage.ts'

// Bevelled vanes pivot in pairs. The trailing edges close last.
function wing(c:Pen,s:SolarFrame){
  for(let i=6;i>=0;i--){
    const span=(3.15-i*.29)*s.open*(1-.65*s.fold)
    c.save()
    c.translate(.54,-.12)
    c.rotate(-1.52+s.open*(.94+i*.215)-s.fold*(.72+i*.17))
    c.scale(span,1)
    const metal=c.createLinearGradient(0,-.23,0,.23)
    for(const [at,color] of [[0,'#fffacc'],[.28,'#ffc855'],[.49,'#fffde1'],[.54,'#c27419'],[1,'#672410']] as const)
      metal.addColorStop(at,color)
    c.fillStyle=metal
    c.beginPath()
    c.moveTo(0,.19)
    c.quadraticCurveTo(.79,.21,1,-.36)
    c.quadraticCurveTo(.68,-.13,.12,-.24)
    c.closePath();c.fill()
    c.fillStyle='#ffffe4'
    c.beginPath();c.moveTo(.08,0);c.quadraticCurveTo(.73,.06,1,-.36)
    c.quadraticCurveTo(.68,.1,.08,.05);c.fill()
    c.restore()
  }
}

export function sunrise(c:Pen,s:SolarFrame,r:number){
  c.save()
  c.scale(r,r)
  c.globalAlpha*=s.alpha
  c.translate(0,-s.lift)
  halo(c,0,0,3.9,'#ec710d',.62)
  c.scale(.55+.45*s.open,.55+.45*s.open)
  c.save()
  c.rotate(s.open*.48+s.fold*.3)
  for(let i=0;i<24;i++){
    c.rotate(tau/24)
    c.fillStyle='#ffc24c'
    c.beginPath();c.moveTo(-.07,-1.23);c.lineTo(0,i%3?-1.52:-2.08)
    c.lineTo(.07,-1.23);c.fill()
  }
  ring(c,1.23,'#ffce56',.06)
  ring(c,1.14,'#fffdd9',.026)
  c.restore()
  wing(c,s)
  c.scale(-1,1);wing(c,s)
  c.globalCompositeOperation='lighter'
  halo(c,0,0,2.2,'#ffb332',.6+s.flash*.15)
  c.restore()
}

export function solarImpact(c:Pen,s:SolarFrame,r:number,t:number){
  c.save()
  c.scale(r,r)
  c.globalCompositeOperation='lighter'
  c.globalAlpha*=s.alpha
  halo(c,0,.85,1.1,'#ffad35',s.flash*.38)
  for(let i=0;i<38;i++){
    const angle=i*2.4,d=.8+noise(i+1)*2.65
    const u=t*(.7+noise(i)*.5)
    const x=Math.cos(angle)*d*u,y=.65+u*(Math.sin(angle)*d-3.1+2.4*u)
    c.fillStyle=i%3?'#ffc04d':'#fffecc'
    c.save();c.translate(x,y);c.rotate(angle+u*5)
    c.fillRect(-.018,-.065,.036,.13*noise(i+8));c.restore()
  }
  c.translate(0,.91);c.scale(1,.31)
  halo(c,0,0,3.8,'#ffbc42',s.flash*.58)
  if(s.wave>0)ring(c,.6+3.4*Math.sqrt(s.wave),'#fff4ae',.085*(1-s.wave))
  c.restore()
}
