import type {Seal} from '../animation/spellCue.ts'
import {veil} from './spellVeil.ts'
import {haze,hues,type Pen} from './spellLight.ts'

// A faceted crystal, lit on the inside and shaded on the outside.
function prism(c:Pen,length:number,w:number,tone:string[]){
  const [dark,light,hot]=tone
  const g=c.createLinearGradient(0,0,0,-length)
  g.addColorStop(0,dark);g.addColorStop(.52,light);g.addColorStop(1,hot)
  c.beginPath();c.moveTo(0,12);c.lineTo(-w,-length*.39)
  c.lineTo(w*.28,-length);c.lineTo(w,-length*.3);c.closePath()
  c.fillStyle=g;c.fill()
  c.lineWidth=1.6;c.strokeStyle=hot;c.stroke()
  c.fillStyle=dark+'a6'
  c.beginPath();c.moveTo(0,12);c.lineTo(w*.28,-length)
  c.lineTo(w,-length*.3);c.fill()
  c.fillStyle=hot
  c.beginPath();c.moveTo(-w,-length*.39);c.lineTo(w*.28,-length)
  c.lineTo(-w*.16,-length*.32);c.fill()
}

function wing(c:Pen,s:Seal,i:number){
  const [dark,light,hot]=hues[s.home]
  const leaf=s.shape==='leaf',blade=s.shape==='slash'
  const l=(103-i*13)*(.88+.12*Math.sin(i+s.u*6)),w=blade?18:13
  const g=c.createLinearGradient(0,0,0,-l)
  g.addColorStop(0,dark);g.addColorStop(.55,light);g.addColorStop(1,hot)
  c.fillStyle=g;c.strokeStyle=hot;c.lineWidth=1.6
  c.beginPath();c.moveTo(-7,10)
  if(blade){c.lineTo(-w,-l*.63);c.lineTo(10,-l);c.lineTo(w,-l*.18)}
  else{
    c.bezierCurveTo(-w*1.7,-l*.4,5,-l*.52,14,-l)
    c.quadraticCurveTo(leaf?40:20,-l*.44,6,0)
  }
  c.closePath();c.fill();c.stroke()
  c.beginPath();c.moveTo(0,4);c.quadraticCurveTo(0,-l*.4,blade?10:14,-l)
  c.quadraticCurveTo(22,-l*.38,6,0);c.fillStyle=dark+'ac';c.fill()
  c.strokeStyle=hot;c.stroke()
}

export function crown(c:Pen,s:Seal){
  const tone=hues[s.home],[dark]=tone
  const {shape,u,bloom}=s
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    c.rotate(-.12*(1-bloom))
    haze(c,79,-75,109,dark,.82)
    if(shape==='orbit'||shape==='inward'||shape==='echo'){
      veil(c,s)
    }else{
      const n=shape==='rays'?10:shape==='slash'?3:shape==='facet'?5:6
      for(let i=n-1;i>=0;i--){
        c.save()
        const t=i/(n-1)
        c.rotate(.32+t*(.44+.36*bloom)+.055*Math.sin(i+u*6))
        c.translate(0,-82)
        c.scale(1,.22+.78*bloom*(1-.44*u**4))
        if(shape==='leaf'||shape==='slash'||shape==='facet'){
          c.rotate(shape==='facet'?-.46-.48*t:shape==='leaf'?.18+.22*t:.16)
          if(shape==='facet')c.scale(.72,1.14)
          wing(c,s,i)
        }else{
          const l=(shape==='rays'?96-(i%2)*47:78+24*Math.cos(i*4))*(1-.5*t)
          prism(c,l,shape==='rays'?5:13,tone)
        }
        c.restore()
      }
    }
    c.restore()
  }
}
