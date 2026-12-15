import {halo} from '../../summon/effects.ts'
import {tau,type Pen} from '../../summon/stage.ts'
import {dropPose,type Style} from './model.ts'
import {draw,stamp,type Effect} from './shared.ts'

const aura={stamp(c:Pen){halo(c,0,6,133,'#ff142a',1)}}
const tones={
  A:['#ff8176','#fc1928','#9e0012','#480313'],
  B:['#ffb095','#e40c30','#770127','#340517'],
  C:['#ff385c','#af002e','#52051e','#210316'],
}

function drop(style:Style):Effect{
  let glow:HTMLCanvasElement
  return {
    stamp(c){
      glow=stamp(aura)
      c.beginPath()
      c.moveTo(0,-100)
      c.bezierCurveTo(-10,-62,-69,-18,-69,27)
      c.bezierCurveTo(-69,117,69,117,69,27)
      c.bezierCurveTo(69,-18,10,-62,0,-100)
      c.closePath()
      c.lineJoin='round'
      c.strokeStyle='#220311'
      c.lineWidth=15
      c.stroke()
      const edge=c.createLinearGradient(-45,-80,45,95)
      const rim=style==='B'?['#fffabb','#bd711c','#ffed92','#aa5311']:
        style==='C'?['#fff5dc','#ffa6ac','#fff3ed','#ff6493']:['#ff7b70','#cd001a','#740313','#fc3237']
      rim.forEach((color,i)=>edge.addColorStop(i/3,color))
      c.strokeStyle=edge
      c.lineWidth=style==='A'?5:10
      c.stroke()
      const fill=c.createRadialGradient(-22,-9,2,0,20,82)
      tones[style].forEach((color,i)=>fill.addColorStop(i/3,color))
      c.fillStyle=fill
      c.fill()
      c.clip()
      if(style==='B'){
        for(let i=0;i<9;i++){
          const a=i*tau/9
          c.beginPath()
          c.moveTo(5,16)
          c.lineTo(145*Math.cos(a),145*Math.sin(a))
          c.lineTo(145*Math.cos(a+tau/9),145*Math.sin(a+tau/9))
          c.fillStyle=i%2?'#ffbc8544':'#41051b42'
          c.fill()
        }
      }
      halo(c,16,66,58,style==='C'?'#ff255e':'#ff5136',style==='C'?1:.63)
      c.fillStyle='#fff8efed'
      c.beginPath()
      c.ellipse(-32,-7,9,27,.53,0,tau)
      c.fill()
      c.beginPath()
      c.arc(-43,26,5,0,tau)
      c.fill()
    },
    paint(c,layer,t,level,burst,s){
      const {x,y,scale,glow:strength}=dropPose(s,t,burst)
      c.translate(x,y)
      c.scale(scale,scale)
      c.globalAlpha*=level
      c.save()
      const radius=1.32+.56*burst
      c.scale(radius,radius)
      draw(c,glow,Math.min(1,strength+burst))
      c.restore()
      draw(c,layer,1)
      if(burst>0){
        c.globalCompositeOperation='lighter'
        draw(c,glow,.72*burst)
      }
    },
  }
}

export const bleed={A:drop('A'),B:drop('B'),C:drop('C')}
