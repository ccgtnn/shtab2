import {tau} from '../../summon/stage.ts'
import {halo,ring} from '../../summon/effects.ts'
import {draw,shatter,type Effect} from './shared.ts'

export const divine:Effect={
  stamp(c){
    const shell=c.createRadialGradient(-9,-13,28,0,0,113)
    shell.addColorStop(0,'#fff4b609')
    shell.addColorStop(.7,'#ffbe3030')
    shell.addColorStop(.95,'#ffe66297')
    shell.addColorStop(1,'#fffbdcee')
    c.fillStyle=shell
    c.beginPath()
    c.arc(0,0,113,0,tau)
    c.fill()
    c.shadowColor='#ffb000'
    c.shadowBlur=15
    ring(c,112,'#fff7ac',2.6)
    halo(c,-67,-78,23,'#fffcd3',.9)
    c.fillStyle='#fffbdcba'
    c.beginPath()
    c.ellipse(-62,-79,23,4,-.65,0,tau)
    c.fill()
  },
  paint(c,layer,t,level,burst){
    draw(c,layer,level)
    c.save()
    c.globalAlpha*=level
    c.lineCap='round'
    for(let i=0;i<3;i++){
      const a=t*.47+i*tau/3
      c.beginPath()
      c.arc(0,0,108,a,a+.34)
      c.lineWidth=2.6
      c.strokeStyle='#fffde6'
      c.stroke()
    }
    c.restore()
    shatter(c,burst,'#ffe572',true)
  },
}
