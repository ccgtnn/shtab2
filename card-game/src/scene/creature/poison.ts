import {outline} from './portrait.ts'
import {geometry,type Geometry} from './geometry.ts'
import {poisonPose} from '../../animation/poison.ts'
import {noise,tau} from '../../summon/stage.ts'
import {ring} from '../../summon/effects.ts'
import {pigments} from './markArt.ts'
import type {Marks} from './marks.ts'
import type {layerCache} from './cache.ts'

type Pen=CanvasRenderingContext2D
type Look=Marks & {poisonEffect:'A'|'B'|'C',poisonScale:number}

// The liquid follows the victim's silhouette even when bubble size changes.
// The death snapshot samples the same layer at full volume.
export function poisonFill(target:Geometry,source:Look){
  const clip=outline(target)
  const {rx,ry}=geometry(target)
  const [light,mid,dark]=pigments[source.poisonColor]
  const liquidColor=source.poisonColor==='acid'?'#30b518':mid
  return (c:Pen,t:number)=>{
    if(t<=0)return
    const {level}=poisonPose(t)
    const y=(ry+10)*(1-2*level)
    const wave=8*Math.sin(4*Math.PI*t)
    c.save()
    c.clip(clip)
    c.beginPath()
    c.moveTo(-rx-5,y-5)
    c.bezierCurveTo(-rx*.55,y+6+wave,rx*.55,y+6-wave,rx+5,y-5)
    const liquid=c.createLinearGradient(0,y,0,y+2*ry)
    liquid.addColorStop(0,light+'be')
    liquid.addColorStop(.09,liquidColor+'ab')
    liquid.addColorStop(.8,liquidColor+'95')
    liquid.addColorStop(1,dark+'bc')
    c.fillStyle=liquid
    c.lineTo(rx+5,ry+12)
    c.lineTo(-rx-5,ry+12)
    c.closePath()
    c.fill()
    c.strokeStyle=light
    c.lineWidth=5
    c.stroke()
    c.restore()
  }
}

export function poisonLayer(cache:ReturnType<typeof layerCache>,s:Look,density:number){
  const [light,mid,dark]=pigments[s.poisonColor]
  const bubble=cache.get(['poisonBubble',s.poisonColor],Math.max(2,density),c=>{
    const g=c.createRadialGradient(-4,-6,1,0,0,15)
    g.addColorStop(0,light)
    g.addColorStop(.24,mid)
    g.addColorStop(.7,dark+'aa')
    g.addColorStop(1,light)
    c.fillStyle=g
    c.beginPath()
    c.arc(0,0,15,0,tau)
    c.lineWidth=3
    c.strokeStyle=dark
    c.stroke()
    c.fill()
    c.fillStyle='white'
    c.beginPath()
    c.arc(-5,-6,3.4,0,tau)
    c.fill()
  },17)
  const fang=cache.get(['poisonFang',s.poisonColor],Math.max(2,density),c=>{
    const tooth=new Path2D('M-20 -41 Q-4 -55 20 -40 Q26 4 -12 52 Q1 0 -20 -41Z')
    const g=c.createLinearGradient(-18,-20,20,6)
    g.addColorStop(0,mid)
    g.addColorStop(.45,'#ffffed')
    g.addColorStop(.62,light)
    g.addColorStop(1,mid)
    c.shadowColor=mid
    c.shadowBlur=10
    c.fillStyle=g
    c.fill(tooth)
    c.strokeStyle=dark
    c.lineWidth=2
    c.stroke(tooth)
  },62)
  const orb=(c:Pen,x:number,y:number,r:number)=>{
    c.save()
    c.translate(x,y)
    c.scale(r/15,r/15)
    bubble(c)
    c.restore()
  }
  return (c:Pen,t:number)=>{
    if(t<=0||t>=1)return
    const {alpha,flash,open,fade}=poisonPose(t)
    c.save()
    c.translate(0,42)
    c.globalAlpha=flash
    ring(c,18+78*open,light,4)
    c.translate(0,10*open)
    const size=s.poisonScale/100
    c.scale(size,size)
    c.globalAlpha=alpha
    if(s.poisonEffect==='A'){
      for(let i=0;i<17;i++){
        const u=(t*.91+i*.618)%1
        const x=(noise(i+33)-.5)*(90+75*u)+10*Math.sin(i+7*u)
        const k=Math.sin(Math.PI*u)
        c.globalAlpha=alpha*Math.sqrt(k)
        orb(c,x,53-185*u,(8+noise(i)*12)*Math.sqrt(k))
      }
    }else if(s.poisonEffect==='B'){
      for(const side of [-1,1]){
        c.save()
        c.scale(side,1)
        c.translate(20+20*open,-28-18*open+32*fade)
        c.rotate(.38*(1-open))
        fang(c)
        if(t>.37){
          const u=(t-.37)/.63
          orb(c,-12,49+58*u*u,8*Math.sin(Math.PI*u))
        }
        c.restore()
      }
    }else{
      c.lineCap='round'
      for(let i=0;i<2;i++){
        for(let j=0;j<23;j++){
          const u=j/23,a=t*8+i*Math.PI-u*2.8
          const r=(46+34*u)*open
          c.globalAlpha=alpha*(1-u)
          c.lineWidth=16*(1-u)+1
          c.strokeStyle=j<12?light:mid
          c.beginPath()
          c.arc(0,-42,r,a-.13,a)
          c.stroke()
          if(!j)orb(c,r*Math.cos(a),-42+r*Math.sin(a),14)
        }
      }
    }
    c.restore()
  }
}
