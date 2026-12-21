import {fade,tau,type Pen} from '../../summon/stage.ts'
import {halo} from '../../summon/effects.ts'

export function splinters(c:Pen,t:number,ice:boolean,power:number){
  const u=fade(t,.1,.93),alpha=power*fade(t,0,.18)*(1-fade(t,.43,.97))
  if(!alpha)return
  const color=ice?'#54ddff':'#ab6aff'
  c.save()
  c.globalCompositeOperation='lighter'
  halo(c,0,0,180,color,alpha*.55)
  for(let i=0;i<12;i++){
    c.save()
    c.rotate(i*tau/12+.15*Math.sin(i*41))
    c.globalAlpha=Math.min(1,alpha)
    const r=(86+u*(92+i%4*19))
    if(ice){
      c.translate(r,0)
      c.rotate((i%2?1:-1)*u*.65)
      const length=22+(i%4)*7
      c.beginPath()
      c.moveTo(-length,0);c.lineTo(-6,10);c.lineTo(length,0);c.lineTo(-6,-10)
      c.closePath();c.fillStyle=color;c.fill()
      c.beginPath();c.moveTo(-length,0);c.lineTo(-6,-10);c.lineTo(length,0)
      c.fillStyle='#ecffff';c.fill()
    }else if(i%2===0){
      c.beginPath();c.moveTo(24*u,0)
      for(let j=1;j<=7;j++)c.lineTo(r*j/7,Math.sin(i*17+j*5+t*24)*22)
      c.lineJoin='round'
      c.strokeStyle=color;c.lineWidth=12;c.stroke()
      c.strokeStyle='#e9e4ff';c.lineWidth=4;c.stroke()
    }
    c.restore()
  }
  c.restore()
}
