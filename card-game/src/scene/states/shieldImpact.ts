import {fragment,shellRadius,shellWave} from '../../animation/shieldImpact.ts'
import {smooth} from '../../animation/summon.ts'
import {halo} from '../../summon/effects.ts'
import {noise,type Pen} from '../../summon/stage.ts'
import {draw} from './shared.ts'

function pieces(c:Pen,angle:number,u:number){
  for(let i=0;i<24;i++){
    const {a,spin,travel,fall,opacity}=fragment(i,u)
    if(!opacity)continue
    const theta=a+angle+.15*spin,r=102+travel
    c.save()
    c.globalAlpha*=opacity
    c.translate(r*Math.cos(theta),r*Math.sin(theta)+fall)
    if(travel>1){
      c.globalCompositeOperation='lighter'
      c.fillStyle='#fff5b3'
      for(let j=0;j<3;j++){
        const d=travel*(.26+.62*noise(i*3+j))
        const direction=theta+2.8*noise(i+j)-1.4
        const x=d*Math.cos(direction),y=d*Math.sin(direction)
        c.fillRect(x-2,y-2,4,4)
        if(!j)halo(c,x,y,14,'#ffb41f',.95)
      }
      c.globalCompositeOperation='source-over'
    }
    c.rotate(theta+spin)
    c.scale(.14+.86*Math.abs(Math.cos(spin*1.6)),.49+.66*noise(i+84))
    const d=12+noise(i+41)*32
    const glass=c.createLinearGradient(-d,0,10,0)
    glass.addColorStop(0,'#ce66112a');glass.addColorStop(.63,'#ffb62b99')
    glass.addColorStop(.89,'#ffdf70');glass.addColorStop(1,'#fffde8')
    c.beginPath();c.moveTo(9,-13);c.quadraticCurveTo(12,0,9,13)
    c.lineTo(-d*.54,9);c.lineTo(-d,-8+noise(i)*15);c.lineTo(-5,-12);c.closePath()
    c.fillStyle=glass;c.fill()
    c.strokeStyle='#fff4b7';c.lineWidth=1.4;c.stroke()
    c.fillStyle='#fff7c7ab'
    c.beginPath();c.moveTo(-d,0);c.lineTo(9,6);c.lineTo(9,12);c.fill()
    if(i%3===0)halo(c,9,3,28,'#ffc12d',.66)
    c.restore()
  }
}

export function shieldImpact(c:Pen,layer:HTMLCanvasElement,angle:number,u:number){
  if(u>=1)return
  if(u<.43){
    c.save();c.rotate(angle)
    const rim=new Path2D()
    for(let i=-64;i<=64;i++){
      const a=i*Math.PI/64,r=shellRadius(a,u)
      rim.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    rim.closePath()
    c.globalAlpha*=1-smooth((u-.18)/.25)
    c.save();c.clip(rim);c.rotate(-angle);draw(c,layer,1);c.restore()
    c.globalCompositeOperation='lighter'
    c.lineJoin='round'
    for(const [width,color] of [[14,'#ff950031'],[7,'#ffbd2b77'],[2.6,'#fff6c5']] as const){
      c.lineWidth=width;c.strokeStyle=color;c.stroke(rim)
    }
    const a=shellWave(u),x=104*Math.cos(a),h=110*Math.sin(a)
    // Project the moving latitude of the pressure wave onto the dome.
    c.save();c.clip(rim)
    c.lineCap='round'
    for(const [width,color] of [[26,'#ff84002b'],[11,'#ffb52062'],[3,'#fffade']] as const){
      c.beginPath();c.moveTo(x,-h)
      c.bezierCurveTo(x-h*.56,-h*.46,x-h*.56,h*.46,x,h)
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    c.restore()
    for(const sign of [-1,1])halo(c,x,h*sign,48,'#ffcb40',.96)
    halo(c,shellRadius(0,u),0,86,'#ffac1a',1-smooth(u/.31))
    halo(c,shellRadius(0,u),0,36,'#fffbd5',1-smooth(u/.24))
    c.restore()
  }
  pieces(c,angle,u)
}
