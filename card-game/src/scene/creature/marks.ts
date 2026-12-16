import {geometry,layout,type Geometry,type Numbers} from './geometry.ts'
import {marks,lowerMarks,type Mark} from './markLayout.ts'
import {glyphs,pigments,type Pigment} from './markArt.ts'
export {marks,type Mark}
export type Marks=Record<Mark,boolean>&Record<`${Mark}Style`|`${Mark}Icon`,'A'|'B'|'C'>&
  Record<`${Mark}Color`,Pigment>&Record<`${Mark}Size`|`${Mark}Y`|`${Mark}Glow`,number>
export function isMark(key:string):key is Mark{return marks.some(k=>k===key)}
export function places(s:Marks & Geometry & Numbers){
  const {rx,card}=geometry(s)
  return lowerMarks(s,rx,card,layout(s))
}
const cuts={
  A:'M0 -25 A25 25 0 1 1 0 25 A25 25 0 1 1 0 -25Z',
  B:'M0 -26 L24 -14 L22 10 Q18 20 0 26 Q-18 20 -22 10 L-24 -14Z',
  C:'M0 -26 L26 0 0 26 -26 0Z'
}
type Pen=CanvasRenderingContext2D
export function paintMarks(c:Pen,s:Marks,row:ReturnType<typeof places>){
  for(const {key,x,y,r} of row){
    c.save()
    c.translate(x,y)
    c.scale(r/27,r/27)
    paintMark(c,s,key)
    c.restore()
  }
}
export function paintMark(c:Pen,s:Marks,key:Mark){
    const [light,mid,dark]=pigments[s[`${key}Color`]]
    const style=s[`${key}Style`]
    const shape=new Path2D(cuts[style])
    c.save()
    c.lineJoin='round'
    const metal=c.createLinearGradient(0,-26,0,26)
    ;[light,mid,dark,mid,light].forEach((color,i)=>metal.addColorStop(i/4,color))
    c.fillStyle=dark
    c.shadowColor=light
    c.shadowBlur=s[`${key}Glow`]/9
    c.fill(shape)
    c.shadowBlur=0
    c.strokeStyle='#080b18'
    c.lineWidth=5
    c.stroke(shape)
    c.strokeStyle=metal
    c.lineWidth=3
    c.stroke(shape)
    const gem=c.createRadialGradient(-6,-16,0,0,-4,26)
    gem.addColorStop(0,mid)
    gem.addColorStop(.7,dark)
    gem.addColorStop(1,'#060817')
    c.fillStyle=gem
    c.fill(shape)
    if(style==='C')c.scale(.84,.84)
    const icon=new Path2D(glyphs[key][s[`${key}Icon`]])
    c.strokeStyle='#080d17'
    c.lineWidth=2
    c.stroke(icon)
    c.fillStyle=light
    c.fill(icon,'evenodd')
    c.restore()
}
