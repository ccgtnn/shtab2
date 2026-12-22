import {restorationFrame} from '../../animation/restoration.ts'
import type {Circle} from '../aim.ts'

export function restoration(c:CanvasRenderingContext2D,to:Circle,amount:number,age:number){
  const frame=restorationFrame(age)
  if(!frame||to.r<=0)return
  const {t,radius,light,label,y}=frame
  c.save()
  c.translate(to.x,to.y)
  c.scale(to.r,to.r)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=light
  const glow=c.createRadialGradient(0,0,0,0,0,1.48)
  glow.addColorStop(0,'#13d68444')
  glow.addColorStop(.44,'#02c47428')
  glow.addColorStop(radius/1.48,'#0dff9ecc')
  glow.addColorStop(1,'#00aa6600')
  c.fillStyle=glow
  c.fillRect(-1.5,-1.5,3,3)
  // Two tapered streams climb from the foot of the portrait.
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    for(let lane=0;lane<2;lane++){
      const head=Math.min(1,t*2.5)*3.32-lane*.32
      const start=Math.max(0,head-2.2+t*1.6)
      if(head<=start)continue
      const ribbon=new Path2D()
      for(let i=0;i<=48;i++){
        const u=1-Math.abs(1-i/24),a=start+(head-start)*u
        const r=radius+lane*.12+Math.sin(a*2-t*8)*.09+(i<24?1:-1)*Math.sin(Math.PI*u)*(lane?.018:.064)
        ribbon.lineTo(Math.sin(a)*r,Math.cos(a)*r)
      }
      c.fillStyle=lane?'#fff3a6':'#65ffca'
      c.fill(ribbon)
    }
    c.restore()
  }
  for(let i=0;i<16;i++){
    const v=(t-(i%5)*.047)*1.32
    if(v<=0||v>=1)continue
    const x=Math.cos(i*2.4)*(.94-.24*v)+.14*Math.sin(v*5+i)
    const h=.99-(i%3)*.31-v*(1.6+(i%4)*.21)
    const size=(i%3?.083:.17)*Math.sin(v*Math.PI)
    c.save()
    c.translate(x,h)
    c.scale(size,size)
    c.globalAlpha=Math.sin(v*Math.PI)
    c.fillStyle=i%3?'#aaffa7':'#ffe587'
    c.beginPath()
    c.moveTo(0,-1.6)
    c.quadraticCurveTo(0,0,.78,0)
    c.quadraticCurveTo(0,0,0,1.6)
    c.quadraticCurveTo(0,0,-.78,0)
    c.quadraticCurveTo(0,0,0,-1.6)
    c.fill()
    c.restore()
  }
  c.globalCompositeOperation='source-over'
  c.globalAlpha=label
  c.font='bold '+Math.max(.76,19/to.r)+'px Georgia,serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineJoin='round'
  c.strokeStyle='#04251f'
  c.lineWidth=.13
  const ink=c.createLinearGradient(0,y-.32,0,y+.3)
  ink.addColorStop(0,'#ffffde');ink.addColorStop(.5,'#caffcc');ink.addColorStop(1,'#4bffa6')
  c.fillStyle=ink
  c.strokeText('+'+amount,0,y)
  c.fillText('+'+amount,0,y)
  c.restore()
}
