import {noise,tau} from '../../summon/stage.ts'
import {ring} from '../../summon/effects.ts'
import {draw,type Effect} from './shared.ts'
import {iceMask,thaw} from './iceGlass.ts'

export const freeze:Effect={
  stamp(c){
    const frost=c.createRadialGradient(-6,-8,8,0,0,95)
    frost.addColorStop(0,'#ccefff1a')
    frost.addColorStop(.55,'#4cafff55')
    frost.addColorStop(.79,'#075bc5a6')
    frost.addColorStop(.94,'#7ce5ffdf')
    frost.addColorStop(1,'#edfffff5')
    c.fillStyle=frost;c.beginPath();c.arc(0,0,95,0,tau);c.fill()
    c.save()
    for(let i=0;i<32;i++){
      c.rotate(tau/32)
      const d=45+noise(i)*36,x=12*noise(i+7)-6
      c.beginPath();c.moveTo(-10,-92);c.lineTo(x,-d);c.lineTo(11,-92)
      c.fillStyle=i%3?'#d0faff78':'#124cbd96';c.fill()
      c.lineTo(x+2,-80);c.lineTo(x,-d)
      c.fillStyle='#55bfff85';c.fill()
      c.lineWidth=1;c.strokeStyle='#efffffb5';c.stroke()
      if(i%3)continue
      c.save();c.rotate(.15*Math.sin(i))
      for(let j=0;j<6;j++){
        const y=-87+j*5
        c.beginPath();c.moveTo(-10+j,y+8);c.lineTo(0,y);c.lineTo(10-j,y+8)
        c.moveTo(0,y);c.lineTo(0,y+7)
        c.strokeStyle='#e6ffffcf';c.lineWidth=1.6;c.stroke()
      }
      c.restore()
    }
    c.restore()
    c.shadowBlur=13;c.shadowColor='#4acaff'
    ring(c,93,'#d6ffff',2.6)
  },
  paint(c,layer,t,level,burst){
    if(level>0){
      c.save();iceMask(c,level)
      draw(c,layer,Math.sqrt(level))
      c.beginPath();c.arc(0,0,93,0,tau);c.clip()
      c.rotate(-.55)
      const x=148*Math.sin(t*1.23)
      const shine=c.createLinearGradient(x-43,0,x+43,0)
      shine.addColorStop(0,'#bcffff00');shine.addColorStop(.46,'#d5ffff22')
      shine.addColorStop(.52,'#efffff68');shine.addColorStop(.57,'#bcffff12')
      shine.addColorStop(1,'#bcffff00')
      c.globalAlpha*=level;c.fillStyle=shine;c.fillRect(-95,-95,190,190)
      c.restore()
    }
    thaw(c,burst)
  },
}
