import {lifeFlight} from '../../animation/lifeFlight.ts'
import {pigments,type Pigment} from './markArt.ts'
import type {Circle} from '../aim.ts'

export function drainFlow(c:CanvasRenderingContext2D,from:Circle,to:Circle,t:number,color:Pigment,power:number){
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy)
  const [light,mid,dark]=pigments[color]
  const size=Math.max(4,Math.min(11,to.r*.18))
  const {drops,opacity}=lifeFlight(t,d,size)
  if(!opacity||!d)return
  c.save()
  c.translate(from.x,from.y)
  c.rotate(Math.atan2(dy,dx))
  c.globalAlpha=opacity*power/100
  for(const {x,y,r,rotation} of drops){
    c.save()
    c.translate(x,y)
    c.rotate(rotation)
    c.scale(r,r)
    c.globalCompositeOperation='lighter'
    const halo=c.createRadialGradient(0,0,0,0,0,3)
    halo.addColorStop(0,mid);halo.addColorStop(1,mid+'00')
    c.fillStyle=halo
    c.fillRect(-3,-3,6,6)
    c.globalCompositeOperation='source-over'
    const glass=c.createRadialGradient(.4,.25,.05,0,0,1.27)
    glass.addColorStop(0,'#fff9ee');glass.addColorStop(.31,light)
    glass.addColorStop(.66,mid);glass.addColorStop(.88,dark);glass.addColorStop(1,light)
    c.fillStyle=glass
    c.beginPath()
    c.moveTo(-2.25,0)
    c.bezierCurveTo(-1,.16,-.75,1,.12,1)
    c.bezierCurveTo(1.5,1,1.5,-1,.12,-1)
    c.bezierCurveTo(-.75,-1,-1,-.16,-2.25,0)
    c.fill()
    c.strokeStyle=light;c.lineWidth=.09;c.stroke()
    c.fillStyle='#fff'
    c.beginPath();c.ellipse(.28,-.62,.31,.1,.35,0,Math.PI*2);c.fill()
    c.restore()
  }
  c.restore()
}
