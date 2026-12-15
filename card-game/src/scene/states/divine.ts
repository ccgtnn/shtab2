import {tau,noise,type Pen} from '../../summon/stage.ts'
import {halo,ring} from '../../summon/effects.ts'
import {draw,shatter,type Effect} from './shared.ts'

const classic:Effect={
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
    breakShell(c,burst)
  },
}

function breakShell(c:Pen,u:number){
  if(u<=0||u>=1)return
  if(u<.32){
    c.save()
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=Math.sin(Math.PI*u/.32)
    ring(c,108+42*u,'#ffe993',6*(1-u))
    halo(c,0,0,128,'#ffcd59',.54)
    c.restore()
  }
  shatter(c,u,'#ffe572',true)
}

function shell(c:Pen,magic:boolean){
  const tint=c.createRadialGradient(-20,-28,8,0,0,114)
  tint.addColorStop(0,'#fffbd807')
  tint.addColorStop(.55,magic?'#ffb11d27':'#ffec980c')
  tint.addColorStop(.82,'#ffb32447')
  tint.addColorStop(.94,'#ffc23899')
  tint.addColorStop(1,'#fff6a9f5')
  c.beginPath()
  c.arc(0,0,114,0,tau)
  c.fillStyle=tint
  c.fill()
  c.save()
  c.shadowBlur=18
  c.shadowColor='#ffac12'
  ring(c,113,'#fff8b9',2.8)
  c.restore()
  // A broad curved reflection and a narrower caustic on the opposite side.
  c.beginPath()
  c.arc(0,0,107,0,tau)
  c.clip()
  c.rotate(-.64)
  const sheen=c.createLinearGradient(0,-108,0,-34)
  sheen.addColorStop(0,'#fffefaac')
  sheen.addColorStop(.56,'#fff9d44b')
  sheen.addColorStop(1,'#fff3bd00')
  c.fillStyle=sheen
  c.beginPath()
  c.ellipse(0,-82,84,49,0,0,tau)
  c.fill()
  c.fillStyle='#fffef3e6'
  c.beginPath()
  c.ellipse(-9,-90,31,6,-.06,0,tau)
  c.fill()
  c.lineCap='round'
  for(const [r,start,end,w,color] of [
    [102,.66,2.16,4,'#fffabdcc'],[95,1,1.86,1.5,'#fff6b18a'],[98,3.34,4.14,2,'#fffefaad'],
  ] as const){
    c.strokeStyle=color
    c.lineWidth=w
    c.beginPath()
    c.arc(0,0,r,start,end)
    c.stroke()
  }
  halo(c,28,91,41,'#ffdb56',.88)
}

const glass:Effect={
  stamp(c){shell(c,false)},
  paint(c,layer,t,level,burst){
    c.save()
    c.rotate(.045*Math.sin(t*.9))
    draw(c,layer,level)
    c.restore()
    breakShell(c,burst)
  },
}

const magic:Effect={
  stamp(c){shell(c,true)},
  paint(c,layer,t,level,burst){
    draw(c,layer,level)
    c.save()
    c.globalCompositeOperation='lighter'
    c.lineCap='round'
    const power=c.globalAlpha
    for(let i=0;i<4;i++){
      const angle=t*(i%2 ? .41 : -.32)+i*1.57
      const r=93+9*Math.sin(t+i*2)
      c.strokeStyle=i%2?'#ffb237':'#fff3b8'
      c.beginPath()
      c.ellipse(0,0,109,r,angle,-1.22,.95)
      for(const w of [12,5,1.6]){
        c.lineWidth=w
        c.globalAlpha=power*level*(.65+.22*Math.sin(t*2+i))/(w**.8)
        c.stroke()
      }
    }
    for(let i=0;i<12;i++){
      const u=(noise(i+7)+t*.34)%1
      const a=i*2.4+.49*u
      const r=88+25*u
      const size=Math.sin(u*Math.PI)
      c.globalAlpha=power*level*size
      c.fillStyle='#fff198'
      c.beginPath()
      c.arc(r*Math.cos(a),r*Math.sin(a),2.5*size,0,tau)
      c.fill()
    }
    c.restore()
    breakShell(c,burst)
  },
}

export const divine={A:classic,B:glass,C:magic}
