import type {Kind} from './heat.ts'
import type {Pen} from '../../summon/stage.ts'

const flame=new Path2D('M 0 10 C -6 10 -11 4 -6 -5 Q -6 -1 -4 0 C -5 -5 1 -8 -1 -14 C 6 -10 2 -5 6 -3 L 7 -7 C 12 4 6 10 0 10')
const heart=new Path2D('M 0 9 Q -6 7 -2 1 L -1 4 Q 2 1 1 -4 Q 8 5 0 9')
export function mark(c:Pen,k:Kind,count:number,r:number){
  c.save()
  const x=k===1 ? .68:0,y=k===1?-.73:k===2 ? .73:.96
  c.translate(x,y)
  const size=Math.max(1/136,1/(r*2.25))
  c.scale(size,size)
  const metal=c.createLinearGradient(0,-16,0,16)
  metal.addColorStop(0,'#ffebad');metal.addColorStop(.5,'#a66428');metal.addColorStop(1,'#ffe9ab')
  c.shadowColor='#080309';c.shadowBlur=5
  c.fillStyle=k===1?'#490f0b':'#1e0c0a'
  c.lineWidth=1.8;c.strokeStyle=metal
  if(k===2){
    const shade=c.createRadialGradient(0,0,4,0,0,32)
    shade.addColorStop(0,'#190704e0')
    shade.addColorStop(1,'#19070400')
    c.fillStyle=shade;c.fillRect(-32,-32,64,64)
  }else{
    c.beginPath()
    if(k===0)c.roundRect(-27,-15,54,30,13)
    else{
      c.moveTo(0,-21);c.lineTo(25,-11);c.lineTo(22,10)
      c.lineTo(0,21);c.lineTo(-22,10);c.lineTo(-25,-11);c.closePath()
    }
    c.fill();c.stroke()
  }
  c.save()
  c.translate(-11,1)
  c.shadowColor='#ff4c00';c.shadowBlur=4
  const fire=c.createLinearGradient(0,-12,0,9)
  fire.addColorStop(0,'#ffe788');fire.addColorStop(.38,'#ff9416');fire.addColorStop(1,'#ff3103')
  c.strokeStyle='#461206';c.stroke(flame);c.fillStyle=fire;c.fill(flame)
  c.fillStyle='#fff2a8';c.fill(heart)
  c.restore()
  c.font='bold 25px Georgia';c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#fff2c8';c.strokeStyle='#250704';c.lineWidth=4
  c.strokeText(String(count),9,1,20);c.fillText(String(count),9,1,20)
  c.restore()
}
