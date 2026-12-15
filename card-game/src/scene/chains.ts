import {Container,Graphics,Text,type Sprite} from 'pixi.js'
import type {Arena,Hit} from '../animation/arena.ts'
import type {Timeline} from '../animation/timeline.ts'
import {bolt} from '../animation/elements.ts'
import {clamp} from '../animation/death.ts'
import {rim,type Circle,type Point} from './aim.ts'

type Sample=ReturnType<Timeline['sample']>

// Stretch the existing fork geometry between the source and the live rim.
function lightning(g:Graphics,a:Circle,end:Point,u:number,fade:number,phase:number){
  const p=bolt(0,phase)
  const x=(end.x-a.x)*u,y=(end.y-a.y)*u
  const n=Math.hypot(x,y)||1
  const width=Math.min(62,n*.8)
  const point=(i:number)=>{
    const t=i===8?1:p[i],side=i===8?0:p[i+1]*width
    return {x:a.x+x*t-y/n*side,y:a.y+y*t+x/n*side}
  }
  const nodes=[0,2,4,6,8,10,12].map(point)
  for(const [size,color,alpha] of [[10,0x5936ff,.24],[4,0x28bcff,.72],[1.6,0xf1ffff,1]]){
    g.moveTo(a.x,a.y)
    for(const node of nodes.slice(1,5))g.lineTo(node.x,node.y)
    g.moveTo(nodes[2].x,nodes[2].y).lineTo(nodes[5].x,nodes[5].y).lineTo(nodes[6].x,nodes[6].y)
    g.stroke({width:size,color,alpha:alpha*fade,join:'round',cap:'round'})
  }
}

export class ChainLayer extends Container{
  private fx=this.addChild(new Graphics())
  private numbers:Text[]=[]
  private used=0
  reset(){
    this.clear()
    for(const l of this.numbers)l.destroy()
    this.numbers=[]
  }
  clear(){
    this.fx.clear()
    for(const l of this.numbers)l.visible=false
    this.used=0
  }
  mark(arena:Arena,units:Sprite[]){
    units.forEach((unit,i)=>{
      if(!arena.shown[i]||!arena.busy(i))return
      const r=unit.scale.x*140.5
      const x=unit.x,y=unit.y-r*.82
      this.fx.circle(x,y,7).fill({color:0x211529,alpha:.94}).stroke({color:0xffcc7a,width:1.2})
      this.fx.moveTo(x,y-4).lineTo(x,y).lineTo(x+3,y+1)
        .stroke({color:0xffe3ae,width:1.7,cap:'round'})
    })
  }
  draw(hit:Hit,{a,b,m}:Sample,points:Circle[]){
    const {kind,index,damage}=hit.pulse!
    const {age,point}=m,g=this.fx,r=b.r
    const u=clamp(hit.elapsed/hit.times.contact)
    const fade=1-clamp(age/235)
    const x=a.x+(point.x-a.x)*u,y=a.y+(point.y-a.y)*u
    if(fade>0 && !hit.pulse?.storm && kind!=='fire'){
      if(kind==='bolt'){
        lightning(g,a,point,u,fade,index*.43+hit.elapsed/350)
        g.circle(x,y,r*.26).fill({color:0x9defff,alpha:.66*fade})
        if(age>=0)g.circle(x,y,r*(1.25-fade)).stroke({color:0x98edff,width:3,alpha:fade})
      }else if(kind==='wave'){
        // Connect all columns into a single advancing front, including staggered rows.
        const col=hit.to-7
        const next=col<6?rim(points[hit.to+1]):undefined
        if(next){
          const source=rim(points[col+1])
          const nx=source.x+(next.x-source.x)*u,ny=source.y+(next.y+next.r-source.y)*u
          for(const [width,color,alpha] of [[r,0x26a5dc,.25],[r*.33,0x39f5dd,.55],[2,0xffffe5,1]]){
            g.moveTo(x,y).quadraticCurveTo((x+nx)/2,(y+ny)/2-r*.32,nx,ny)
              .stroke({width,color,alpha:alpha*fade,cap:'round'})
          }
        }
      }else if(kind==='blast'){
        const radius=Math.max(1,Math.hypot(x-a.x,y-a.y))
        g.circle(a.x,a.y,radius).fill({color:0xff5629,alpha:.13*fade})
          .stroke({width:r*.16,color:0xff962e,alpha:.52*fade})
        g.moveTo(a.x,a.y).lineTo(x,y).stroke({width:3,color:0xffdd88,alpha:fade})
      }else{
        const k=u*u
        const px=a.x+(point.x-a.x)*k,py=a.y+(point.y-a.y)*k
        for(const [width,color] of [[r*.32,0xff8936],[2.6,0xfff4c9]]){
          g.moveTo(px+(a.x-px)*.66,py+(a.y-py)*.66).lineTo(px,py)
            .stroke({width,color,alpha:fade*.8,cap:'round'})
        }
      }
    }
    if(age<0)return
    // One label per live contact, independent of the ordinary attack labels.
    let l=this.numbers[this.used++]
    if(!l){
      l=this.addChild(new Text({style:{fontFamily:'Georgia',fontSize:32,fontWeight:'bold',
        fill:0xfff1c4,stroke:{color:0x42122a,width:5}}}))
      l.anchor.set(.5)
      this.numbers.push(l)
    }
    const t=age/(hit.times.end-hit.times.contact)
    l.text='−'+damage
    l.visible=true
    l.scale.set(Math.min(1.12,Math.max(.6,r/36))*(1+.25*Math.sin(Math.PI*clamp(age/124))))
    l.position.set(b.x,Math.max(21,b.y-r*t*(2-t)))
    l.alpha=Math.min(1,(1-t)*3)
  }
}
