import {impact,mix,smooth} from '../animation/summon'
import {face,halo,landing,scatter} from './effects'
import type {Art} from './art'
import type {Stage,Pen} from './stage'

// Break the actual card surface into triangles, carrying the print with each shard.
function fracture(c:Pen,art:Art,w:number,u:number,strength:number){
  const h=w*1.52
  for(let i=0;i<24;i++){
    const x=((i>>1)%3-1)*w/3,y=(Math.floor(i/6)-1.5)*h/4
    const sign=i%2?1:-1
    c.save()
    c.translate(x+u*(x+sign*w*.18)*strength,y+u*(w*.85-y))
    c.rotate(sign*u*(1+i%5))
    c.scale(1-u,1-u)
    c.beginPath()
    c.moveTo(-w/6,-h/8)
    c.lineTo(w/6,h/8)
    c.lineTo(sign*w/6,-sign*h/8)
    c.closePath()
    c.clip()
    c.drawImage(art.full,-x-w/2,-y-h/2,w,h)
    c.lineWidth=3
    c.strokeStyle=art.color
    c.shadowBlur=10*strength
    c.shadowColor=art.color
    c.stroke()
    c.restore()
  }
}
export function rift(s:Stage){
  const {c,a,t,art,strength}=s,{x,y,r}=a.unit.pose,from=a.from
  const u=(t-impact.C)/(1-impact.C)
  const bounce=u>0?Math.sin(Math.PI*u)*(1-u):0
  const fly=smooth(t/.29),morph=smooth((t-.22)/.31)
  const width=mix(from.width,r*2.08,fly)
  const open=Math.sin(Math.PI*smooth(t/.92))
  c.save()
  c.scale(1,.23+.12*open)
  halo(c,0,0,r*2.6*open,art.color,strength)
  c.beginPath()
  for(let i=0;i<=20;i++){
    const dx=(i-10)/10
    c.lineTo(dx*r*2.4*open,Math.sin(i*13.8)*r*.28*(1-Math.abs(dx)))
  }
  c.strokeStyle='#efffff'
  c.shadowColor=art.color
  c.shadowBlur=14
  c.lineWidth=2+open*4
  c.stroke()
  c.restore()
  landing(s)
  c.save()
  c.translate((from.x-x)*(1-fly),mix(from.y-y,-r*.9,fly))
  c.rotate(from.angle*(1-fly))
  if(morph<1&&!a.unit.card.profile?.cardExit){
    c.globalAlpha=1-morph
    if(morph>0)fracture(c,art,width,morph,strength)
    else c.drawImage(art.full,-width/2,-width*.76,width,width*1.52)
  }
  c.restore()
  if(t>.43){
    const rise=smooth((t-.43)/.36)
    c.save()
    c.globalAlpha=rise
    c.translate(0,r*(1-rise))
    face(c,art.image,r*(.24+.66*rise+.12*bounce),art.color)
    c.restore()
  }
  scatter(c,a,t,art.color,strength)
}
