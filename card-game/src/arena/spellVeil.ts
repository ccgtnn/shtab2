import type {Seal} from '../animation/spellCue.ts'
import {haze,glint,hues,type Pen} from './spellLight.ts'

// Half of the spell, mirrored by the caller behind the hero.
export function veil(c:Pen,s:Seal){
  const [dark,light,hot]=hues[s.home]
  c.scale(.58+.42*s.bloom,.6+.4*s.bloom)
  c.globalCompositeOperation='lighter'
  if(s.shape==='orbit'){
    for(let i=0;i<3;i++){
      c.save();c.translate(0,-77);c.rotate(.35*Math.sin(s.u*5+i*2))
      const r=133+i*14,h=44+i*18
      c.beginPath();c.ellipse(0,0,r,h,0,-1.55,1.55)
      c.strokeStyle=light+'55';c.lineWidth=6;c.stroke()
      c.strokeStyle=hot;c.lineWidth=1.5;c.stroke()
      const a=1.24*Math.sin(s.u*5+i*2)
      const x=r*Math.cos(a),y=h*Math.sin(a)
      haze(c,x,y,31,light,.9);glint(c,x,y,15,hot)
      c.restore()
    }
  }else if(s.shape==='inward'){
    for(let i=0;i<4;i++){
      const k=Math.sin(i*7-s.u*6)
      const x=62+i*25,y=-124+42*k-10*i
      c.beginPath();c.moveTo(56,-12)
      c.bezierCurveTo(124+i*20,-60,132+i*18,-172-43*k,x,y)
      c.bezierCurveTo(128+i*20,-144-28*k,105+i*18,-50,74,-30)
      c.fillStyle=dark+'a6';c.fill()
      c.strokeStyle=light+'b0';c.lineWidth=2;c.stroke()
      haze(c,x,y,25,light,.7)
      c.save();c.globalCompositeOperation='source-over'
      c.fillStyle='#170529';c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill()
      c.strokeStyle=hot;c.lineWidth=1.7;c.stroke();c.restore()
    }
  }else{
    for(let i=0;i<6;i++){
      const f=(s.u*1.4+i/6)%1
      c.save();c.globalAlpha*=Math.sin(Math.PI*f)
      c.translate(0,-136*f)
      c.beginPath();c.moveTo(0,-71)
      c.bezierCurveTo(67,-90,93,18,174,-63+f*67)
      c.bezierCurveTo(86,37,66,-76,0,-71)
      c.fillStyle=light+'78';c.fill()
      c.strokeStyle=hot;c.lineWidth=1.4;c.stroke()
      glint(c,114,-30+f*25,8,hot)
      c.restore()
    }
  }
}
