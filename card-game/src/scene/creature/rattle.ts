import {rattlePose} from '../../animation/rattle.ts'
import {ring} from '../../summon/effects.ts'
import {glyphs,pigments} from './markArt.ts'
import type {Marks,places} from './marks.ts'
import type {layerCache} from './cache.ts'

type Pen=CanvasRenderingContext2D
type Origin=ReturnType<typeof places>[number]

export function rattleLayer(cache:ReturnType<typeof layerCache>,s:Marks,p:Origin,density:number){
  const [light,mid,dark]=pigments[s.rattleColor]
  const sigil=cache.get(['rattlePulse',s.rattleIcon,s.rattleColor],Math.max(2,density),c=>{
    const path=new Path2D(glyphs.rattle[s.rattleIcon])
    const glow=c.createRadialGradient(0,0,2,0,0,37)
    glow.addColorStop(0,light)
    glow.addColorStop(.46,mid+'cc')
    glow.addColorStop(1,dark+'00')
    c.fillStyle=glow
    c.fillRect(-38,-38,76,76)
    c.lineJoin='round'
    c.lineWidth=3
    c.strokeStyle=dark
    c.stroke(path)
    c.fillStyle=light
    c.fill(path,'evenodd')
  },39)
  return (c:Pen,t:number)=>{
    if(t<=0||t>=1)return
    const {lift,flare,opacity,scale}=rattlePose(t)
    const x=p.x*(1-lift),y=p.y-(p.y+72)*lift
    c.save()
    c.translate(p.x,p.y)
    if(flare>0){
      c.globalAlpha=flare
      ring(c,p.r*(1+1.6*t),light,3)
    }
    c.lineCap='round'
    for(let i=0;i<12;i++){
      const u=(t+i*.618)%1
      const a=i*2.4+3*t
      const dx=(x-p.x)*u+Math.cos(a)*(26+u*46)
      const dy=-u*(p.y-y+26)
      c.globalAlpha=opacity*Math.sin(Math.PI*u)*.92
      c.strokeStyle=i%3?light:mid
      c.lineWidth=i%3?2.4:4
      c.beginPath()
      c.moveTo(dx,dy)
      c.lineTo(dx+Math.sin(a)*3,dy-4-7*u)
      c.stroke()
    }
    c.translate(x-p.x,y-p.y)
    const size=scale*Math.max(.85,p.r/27)
    c.scale(size,size)
    c.globalAlpha=opacity
    sigil(c)
    c.restore()
  }
}
