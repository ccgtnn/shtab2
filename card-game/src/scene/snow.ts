import {noise,tau,type Pen} from '../summon/stage.ts'
import type {Circle} from './aim.ts'
import {mist,sigil,unit} from './frostArt.ts'

// A continuous jet. The leading edge reaches the selected centre at t=1.
export function snowJet(c:Pen,a:Circle,b:Circle,t:number,r:number){
  if(t<0||t>=1.92||r<=0)return
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
  c.save()
  c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
  const opacity=c.globalAlpha*unit((1.92-t)*4)
  c.lineCap='round'
  for(let i=0;i<248;i++){
    const seed=noise(i+74),u=(t-.86*seed)*(.86+.14*noise(i+417))
    if(u<=0||u>1.13)continue
    const alpha=opacity*unit(u*12)*unit((1.13-u)*6)
    const spread=r*(.16+.75*u)
    const spin=noise(i+36)*tau+u*8
    const x=d*u,y=spread*((noise(i+968)-.5)*1.65+.24*Math.sin(spin))
    c.globalAlpha=alpha
    if(i<16){
      mist(c,i,x,y,r*2.7,spread*2.4,.29)
    }else if(i%13===0){
      sigil(c,x,y,Math.max(2.2,r*(.09+.1*seed)),spin)
    }else{
      const size=Math.max(.65,r*(.014+.047*noise(i+26)))
      if(i%4===0){
        c.strokeStyle='#acf5ffad';c.lineWidth=size
        c.beginPath();c.moveTo(x,y);c.lineTo(x-d*.045,y-spread*.08*Math.cos(spin));c.stroke()
      }else{
        c.fillStyle=i%3?'#f5ffff':'#9bdcff'
        c.beginPath();c.arc(x,y,size,0,tau);c.fill()
      }
    }
  }
  c.restore()
}
