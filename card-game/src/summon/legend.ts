import {mix,smooth,type Arrival} from '../animation/summon'
import type {Art} from './art'
import {halo,ring} from './effects'
import {tau,pulse,type Pen} from './stage'

export function raised(a:Arrival,w:number,h:number){
  const width=Math.min(w*.48,h*.43,218)
  return {...a.from,width,height:width*1.52,angle:0,x:w/2,y:h*.49}
}

export function intro(c:Pen,a:Arrival,art:Art,w:number,h:number,strength:number){
  const t=1+a.elapsed/a.intro
  const dest=raised(a,w,h),from=a.from
  const u=smooth(t/.78),flash=pulse(t,.75,.15)
  const size=mix(from.width,dest.width,u)*(1+.035*Math.sin(Math.PI*t))
  c.save()
  c.translate(mix(from.x,dest.x,u),mix(from.y,dest.y,u)-size*.1*Math.sin(t*Math.PI))
  c.rotate(from.angle*(1-u))
  halo(c,0,0,size*1.18,'#ffb43a',strength*u*.68)
  c.scale(size/348,size/348)
  c.drawImage(art.full,-174,-264,348,528)
  c.globalAlpha=u
  c.drawImage(art.gold,-174,-264,348,528)
  c.save()
  c.beginPath()
  c.roundRect(-150,-216,300,456,14)
  c.roundRect(-137,-203,274,430,10)
  c.clip('evenodd')
  const y=345-720*t
  const shine=c.createLinearGradient(-80,y-86,80,y+86)
  shine.addColorStop(0,'#ffe49100')
  shine.addColorStop(.5,'#fffedd')
  shine.addColorStop(1,'#ffe49100')
  c.fillStyle=shine
  c.fillRect(-154,-220,308,466)
  c.restore()
  c.translate(0,-221)
  c.globalCompositeOperation='lighter'
  halo(c,0,0,105,'#ffb229',flash*strength)
  c.globalAlpha*=Math.min(1,strength)*(1-smooth((t-.82)/.18))
  for(let i=0;i<3;i++){
    c.save()
    c.rotate(i*Math.PI/3+t*1.9)
    c.scale(1,.34)
    ring(c,63,'#ffda72',2)
    const angle=t*tau*(1+i*.25)+i*2
    halo(c,63*Math.cos(angle),63*Math.sin(angle),17,'#fff6cd',1)
    c.restore()
  }
  c.restore()
}
