import {impact,mix,smooth,type Arrival} from '../animation/summon.ts'
import type {Stage} from './stage'

type Pen=CanvasRenderingContext2D
const tau=Math.PI*2
export function halo(c:Pen,x:number,y:number,r:number,color:string,alpha:number){
  c.save()
  c.globalAlpha*=Math.min(1,alpha)
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
  c.restore()
}
export function ring(c:Pen,r:number,color:string,width=1){
  c.beginPath()
  c.arc(0,0,r,0,tau)
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
export function face(c:Pen,image:HTMLImageElement,r:number,color:string,squash=1,round=1){
  const w=r*2,h=w*squash
  c.save()
  c.beginPath()
  c.roundRect(-r,-h/2,w,h,r*round)
  c.clip()
  const scale=Math.max(w/image.width,h/image.height)
  const iw=image.width*scale,ih=image.height*scale
  c.drawImage(image,-iw/2,-h/2+(h-ih)*.25,iw,ih)
  c.restore()
  c.strokeStyle=color
  c.lineWidth=Math.max(1.5,r*.058)
  c.stroke()
}
export function scatter(c:Pen,a:Arrival,t:number,color:string,strength:number){
  const {r}=a.unit.pose
  const heavy=a.variant==='B',rift=a.variant==='C'
  const u=heavy?(t-impact.B)/(1-impact.B):(t-.12)/.78
  if(u<=0||u>=1)return
  c.save()
  c.fillStyle=heavy?'#efbf89':color
  c.shadowColor=color
  c.shadowBlur=heavy?0:6
  for(let i=0;i<Math.round(40*strength);i++){
    const theta=i*2.4,s=.5+(i*37%19)/19
    const x=Math.cos(theta),y=Math.sin(theta)
    const edge=r/Math.max(Math.abs(x),Math.abs(y)/1.5)
    c.save()
    c.globalAlpha=(1-u)*(heavy ? .44:1)
    if(heavy){
      c.translate(x*r*(.7+2*s*u),r*(.65+y*.35-s*Math.sin(u*Math.PI)))
      c.beginPath()
      c.arc(0,0,r*(.05+u*.22),0,tau)
      c.fill()
    }else{
      c.translate(x*(edge+r*u*s),y*edge*(rift?1-u:1)-r*(rift?1-u:1+u*s))
      c.rotate(theta+u*4)
      const size=r*(rift ? .23:.075)*s*(1-u)
      c.beginPath()
      c.moveTo(-size,0)
      c.lineTo(size,-size*.6)
      c.lineTo(size*.3,size)
      c.fill()
    }
    c.restore()
  }
  c.restore()
}
export function landing({c,a,t,art,strength}:Omit<Stage,'fx'>){
  const k=impact[a.variant],u=(t-k)/(1-k),r=a.unit.pose.r
  if(u<0)return
  const heavy=a.variant==='B'
  c.save()
  c.scale(1,heavy ? .5:.78)
  c.globalAlpha=Math.min(1,strength*(1-u))
  ring(c,r*(.78+(heavy?2.55:1.45)*Math.sqrt(u)),heavy?'#ffd89b':art.color,3*(1-u))
  halo(c,0,0,r*2.2,art.color,.8)
  c.restore()
}

export function morphCard(s:Omit<Stage,'fx'>,offset:number,size:number,fall:number){
  const {c,a,t,art,strength}=s,{x,y,r}=a.unit.pose,from=a.from
  const fly=smooth(t/.29),morph=smooth((t-.22)/.31)
  const width=mix(from.width,r*size,fly)
  landing(s)
  c.save()
  c.translate((from.x-x)*(1-fly),mix(from.y-y,r*offset,fly))
  c.rotate(from.angle*(1-fly))
  if(morph>0){
    c.globalAlpha=Math.min(1,morph*3)
    face(c,art.image,mix(width/2,r*.9,fall),art.color,mix(1.52,1,morph),mix(.08,1,morph))
  }
  if(morph<1&&!a.unit.card.profile?.cardExit){
    c.globalAlpha=1-morph
    c.drawImage(art.full,-width/2,-width*.76,width,width*1.52)
  }
  c.restore()
  scatter(c,a,t,art.color,strength)
}
