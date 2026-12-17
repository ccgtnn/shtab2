import type { ArrowPen } from './arrowPaint.ts'
import { crests, crestAt, cycle, palettes, sparkAt, sparkLimit } from '../animation/energy.ts'
import { offset, type Frame, type Path, type Settings } from './aim.ts'

const tau=2*Math.PI
// Static guides reuse the same equidistant samples for every stroke and both strands.
const cache=new WeakMap<Path,Frame[]>()
function samples(path:Path){
  let line=cache.get(path)
  if(!line){
    const count=Math.min(48,Math.max(16,Math.ceil(path.shaft/8)))
    line=Array.from({length:count+1},(_,i)=>path.at(i*path.shaft/count))
    cache.set(path,line)
  }
  return line
}

export function energy(g:ArrowPen,path:Path,s:Settings,width:number,phase:number,active:boolean){
  const c=palettes[s.palette], line=samples(path)
  const power=s.intensity/100
  const glow=s.glow*power*(active?1.2:.9)
  const beat=cycle(phase)
  function stroke(points:{x:number,y:number}[],w:number,color:number,alpha:number){
    if(alpha>0)g.poly(points,false).stroke({width:w,color,alpha:Math.min(1,alpha),cap:'round',join:'round'})
  }
  stroke(line,width*5,c.halo,.045*glow)
  stroke(line,width*3.8,c.halo,.09*glow)
  stroke(line,width*2.7,c.halo,.16*glow)
  stroke(line,width*1.9,c.inner,.26*glow)
  stroke(line,width*1.38,c.inner,.4*glow)
  if(s.palette==='pearl')stroke(line,width+2.5,0x292540,.9)
  stroke(line,width,c.inner,.95)
  stroke(line,width*.44,c.core,1)
  if(!power)return

  const spread=Math.min(width*1.18,path.shaft*.08)
  for(const side of [-1,1]){
    const strand=line.map((frame,i)=>{
      const t=i/(line.length-1)
      const wave=Math.sin(tau*(crests*t-beat)+side*1.38)
      return offset(frame,0,spread*wave*Math.sin(Math.PI*t)**.6)
    })
    stroke(strand,width*.52,c.inner,.24*glow)
    stroke(strand,Math.max(.8,width*.16),c.thread,.9*power)
  }

  for(let i=0;i<crests;i++){
    const t=crestAt(beat,i)
    const fade=Math.min(1,t*10,(1-t)*10)
    const strength=fade*fade*(3-2*fade)
    const span=Math.min(path.shaft*.13,width*4)
    const tail=Array.from({length:6},(_,k)=>path.at(path.shaft*t-span*(1-k/5)))
    stroke(tail,width*2,c.inner,.24*strength*glow)
    stroke(tail,width*.85,c.spark,.65*strength*power)
    stroke(tail.slice(3),width*.77,c.core,.94*strength*power)
  }
  if(!s.particles)return
  for(let i=0;i<sparkLimit;i++){
    const {t,drift,alpha}=sparkAt(beat,i)
    const a=Math.min(1,alpha*power)
    if(a<.02)continue
    const p=offset(path.at(path.shaft*t),0,spread*drift)
    const r=Math.min(2,width*.21)*(.7+i%3*.2)
    if(glow)g.circle(p.x,p.y,r*2.5).fill({color:c.inner,alpha:.19*glow*alpha})
    g.circle(p.x,p.y,r).fill({color:c.spark,alpha:a})
  }
}
