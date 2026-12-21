import type {Seal} from '../animation/spellCue.ts'
import {sigils} from '../shared/sigils.ts'

type Pen=CanvasRenderingContext2D
const colors={
  arcanum:'#b48aff',sun:'#ffb623',legions:'#ff4952',college:'#54ccff',
  cult:'#ed53ff',growth:'#55f691',mirage:'#ff9370',flawless:'#64ffed'
}
const paths=new Map<string,Path2D>()
const tau=Math.PI*2

function ornament(c:Pen,s:Seal,i:number){
  const wave=Math.sin(Math.PI*s.u)
  c.save()
  c.rotate(s.angle+tau*i/s.count)
  c.beginPath()
  switch(s.shape){
    case 'orbit':
      c.ellipse(0,0,80,53,0,-.68,.68)
      c.stroke()
      c.beginPath();c.arc(80,0,5,0,tau)
      break
    case 'rays':
      c.moveTo(62,-4);c.lineTo(68+wave*(i%2?12:29),0);c.lineTo(62,4)
      break
    case 'slash':
      c.rotate(-.4)
      c.moveTo(51,-42);c.lineTo(70,-31);c.lineTo(76,45*wave);c.lineTo(62,17)
      break
    case 'crystal':
      c.translate(67+wave*15,0)
      c.moveTo(-9,0);c.lineTo(0,-6);c.lineTo(14,0);c.lineTo(0,6)
      break
    case 'inward':
      c.moveTo(98-28*s.u,0)
      c.bezierCurveTo(70,42,48,47,28,52)
      c.quadraticCurveTo(74,48,98-28*s.u,0)
      break
    case 'leaf':
      c.translate(61,0);c.rotate(.86-wave*1.4)
      c.moveTo(0,0);c.quadraticCurveTo(8,-13,33*wave,-5)
      c.quadraticCurveTo(19,12,0,0)
      break
    case 'echo':
      for(const r of [64,72+15*wave]){
        c.beginPath();c.arc(0,0,r,-.46,.46);c.stroke()
      }
      c.beginPath();c.arc(79,-9,4,0,tau)
      break
    case 'facet':
      c.moveTo(66,-14);c.lineTo(69+14*wave,0);c.lineTo(66,14);c.lineTo(64,0)
  }
  c.fill();c.restore()
}

export function paintSigil(c:Pen,s:Seal,x:number,y:number,r:number){
  const hue=colors[s.home]
  let path=paths.get(s.home)
  if(!path){path=new Path2D(sigils[s.home]);paths.set(s.home,path)}
  c.save()
  c.translate(x,y)
  const scale=r*s.size/100
  c.scale(scale,scale)
  c.globalAlpha*=s.alpha
  const aura=c.createRadialGradient(0,0,18,0,0,104)
  aura.addColorStop(0,'#07091a');aura.addColorStop(.45,'#0b0d21ed')
  aura.addColorStop(.57,hue+'ab');aura.addColorStop(1,hue+'00')
  c.fillStyle=aura;c.fillRect(-104,-104,208,208)
  c.strokeStyle=hue;c.lineWidth=3
  c.beginPath();c.arc(0,0,57,0,tau);c.stroke()
  const gold=c.createLinearGradient(0,-80,0,80)
  gold.addColorStop(0,hue);gold.addColorStop(.38,'#fffde6');gold.addColorStop(1,hue)
  c.fillStyle=gold
  for(let i=0;i<s.count;i++)ornament(c,s,i)
  c.scale(2.85,2.85);c.translate(-16,-16)
  c.lineWidth=1.4;c.lineJoin='round';c.strokeStyle='#0b0b24'
  c.stroke(path);c.fill(path,'evenodd')
  c.restore()
}
