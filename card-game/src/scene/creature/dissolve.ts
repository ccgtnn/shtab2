import {front,ember} from '../../animation/fatalEffect.ts'
import {fade,tau,type Pen} from '../../summon/stage.ts'
import {halo} from '../../summon/effects.ts'

// Composite only on the dying unit's private surface, never the neighbours.
export function dissolve(c:Pen,work:Pen,base:HTMLCanvasElement,t:number,poison:boolean,power:number){
  const color=poison?'#84ff45':'#ff6417',hot=poison?'#ecffa4':'#fff0a3'
  work.clearRect(-224,-224,448,448)
  work.drawImage(base,-224,-224,448,448)
  work.save()
  const dir=poison?-1:1
  const edge=new Path2D()
  edge.moveTo(-232,dir*256)
  for(let x=-232;x<=232;x+=8)edge.lineTo(x,front(x,t,poison))
  edge.lineTo(232,dir*256)
  work.globalCompositeOperation='source-atop'
  work.lineJoin='round'
  for(const width of [78,36,14]){
    work.strokeStyle=width===14?hot:color
    work.lineWidth=width
    work.globalAlpha=Math.min(1,power*20/width)
    work.stroke(edge)
  }
  if(!poison){
    work.globalAlpha=power*.85
    work.fillStyle=color
    for(let i=-7;i<=7;i++){
      const x=i*19,y=front(x,t,false)
      const h=32+18*Math.sin(i*7+24*t)+10*Math.sin(i*19-31*t)
      work.beginPath()
      work.moveTo(x-12,y)
      work.bezierCurveTo(x-13,y-h*.6,x+9,y-h*.46,x-5,y-h)
      work.quadraticCurveTo(x+19,y-h*.44,x+9,y)
      work.fill()
    }
  }
  work.globalAlpha=1
  work.globalCompositeOperation='destination-out'
  work.fill(edge)
  work.restore()
  c.drawImage(work.canvas,-224,-224)
  const amount=power*fade(t,0,.18)*(1-fade(t,.69,1))
  halo(c,0,front(0,t,poison),145,color,amount*.5)
  c.save()
  c.globalCompositeOperation='lighter'
  for(let i=0;i<24;i++){
    const {x,y,r,alpha}=ember(i,t,poison)
    if(!alpha)continue
    c.globalAlpha=Math.min(1,alpha*power)
    c.beginPath()
    if(poison){
      c.arc(x,y,r*1.5,0,tau)
      c.lineWidth=3;c.strokeStyle=color;c.stroke()
      c.beginPath();c.arc(x-r*.45,y-r*.5,r*.42,0,tau)
    }else c.ellipse(x,y,r*.77,r*2.15,.33*Math.sin(i+4*t),0,tau)
    c.fillStyle=i%3?color:hot;c.fill()
  }
  c.restore()
}
