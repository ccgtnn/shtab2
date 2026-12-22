import {tau} from '../../summon/stage.ts'
import {draw,type Effect} from './shared.ts'

export const barrier:Effect={
  stamp(c){
    const glass=c.createRadialGradient(-6,-8,60,0,0,121)
    glass.addColorStop(0,'#4436d500')
    glass.addColorStop(.56,'#4a1ed82e')
    glass.addColorStop(.82,'#6534f683')
    glass.addColorStop(.95,'#56dfffc4')
    glass.addColorStop(1,'#5123fc50')
    c.fillStyle=glass;c.beginPath();c.arc(0,0,121,0,tau);c.fill()
    c.lineJoin='round'
    c.shadowBlur=9
    c.shadowColor='#9f5aff'
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      c.strokeStyle='#9563ff'
      c.lineWidth=5
      c.beginPath()
      c.arc(0,0,122,-Math.PI/2-.19,-Math.PI/2+.19)
      c.stroke()
      c.strokeStyle='#e6e2ff'
      c.lineWidth=1.8
      c.beginPath()
      c.moveTo(0,-115)
      c.lineTo(0,-131)
      if(i%3===0){
        c.lineTo(6,-126)
        c.lineTo(-6,-120)
        c.lineTo(0,-115)
      }else if(i%3===1){
        c.moveTo(-7,-128)
        c.lineTo(0,-121)
        c.lineTo(7,-128)
      }else{
        c.lineTo(-6,-124)
        c.lineTo(0,-117)
        c.lineTo(6,-124)
        c.closePath()
      }
      c.stroke()
    }
  },
  paint(c,layer,t,level,burst){
    c.rotate(t*.27+burst*.55)
    c.scale(1+burst*.09,1+burst*.09)
    draw(c,layer,level*(.83+.17*Math.sin(3*t)))
    c.rotate(-t*.61)
    c.globalAlpha*=level
    c.strokeStyle='#80faff'
    c.lineWidth=1.6
    for(let i=0;i<6;i++){
      c.beginPath()
      c.arc(0,0,117,i*tau/6,i*tau/6+.63)
      c.stroke()
    }
  },
}
