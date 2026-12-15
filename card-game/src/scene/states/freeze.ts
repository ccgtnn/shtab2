import {noise,tau} from '../../summon/stage.ts'
import {ring} from '../../summon/effects.ts'
import {draw,shatter,type Effect} from './shared.ts'

export const freeze:Effect={
  stamp(c){
    const frost=c.createRadialGradient(0,0,12,0,0,94)
    frost.addColorStop(0,'#b8efff20')
    frost.addColorStop(.69,'#55caff48')
    frost.addColorStop(1,'#cefaffcf')
    c.fillStyle=frost
    c.beginPath()
    c.arc(0,0,94,0,tau)
    c.fill()
    c.save()
    c.clip()
    for(let i=0;i<40;i++){
      c.rotate(tau/40)
      const tip=88-26*noise(i)
      c.beginPath()
      c.moveTo(-11,-95)
      c.lineTo(0,-tip)
      c.lineTo(8,-94)
      c.fillStyle=i%3?'#eaffff88':'#489cd3aa'
      c.fill()
      c.lineTo(1,-90)
      c.lineTo(0,-tip)
      c.fillStyle='#8bd7ff96'
      c.fill()
      c.lineWidth=.8
      c.strokeStyle='#f0ffffbe'
      c.stroke()
    }
    c.restore()
    c.shadowBlur=16
    c.shadowColor='#45cfff'
    ring(c,92,'#cbffff',2)
  },
  paint(c,layer,t,level,burst){
    if(level>0){
      c.save()
      c.beginPath()
      c.arc(0,0,110,0,tau)
      c.arc(0,0,94*(1-level),0,tau,true)
      c.clip('evenodd')
      draw(c,layer,level*(.92+.08*Math.sin(2*t)))
      c.restore()
    }
    shatter(c,burst,'#a8ebff')
  },
}
