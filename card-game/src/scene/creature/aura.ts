import {pigments,type Pigment} from './markArt.ts'
import {band,type Legend} from './legend.ts'
import {geometry,guardScale,type Geometry,type Guard} from './geometry.ts'

type Pen=CanvasRenderingContext2D
type Aura=Geometry & Guard & Legend & {auraColor:Pigment,auraPower:number,auraSpeed:number,
  auraSpread:number,auraEdge:number,auraStyle:'A'|'B'|'C'}
const turn=Math.PI*2

export function auraVisible(s:{aura:boolean,silence:string}){
  return s.aura&&s.silence==='off'
}

export function wavePose(phase:number,spread:number){
  return {scale:1+phase*spread/100,alpha:spread&&phase<1?Math.sin(Math.PI*phase)**.8:0}
}

export function auraBounds(s:Aura){
  const {rx,ry,width,card}=geometry(s)
  const rim=Math.max(width/2,s.legend?band(s).outer:0)
  const edge=ry*s.auraEdge/100
  const guard=s.taunt==='active'?guardScale(s):undefined
  return {x:Math.max(rx+rim,guard?199*guard.x:0)+edge,
    y:Math.max(ry+rim,guard?220*guard.y:0)+edge,card:card&&!guard}
}

// Paths are shared by the glow, the wave fronts and the moving accents.
export function auraPaint(c:Pen,s:Aura,room:number){
  const [light,mid]=pigments[s.auraColor]
  const {x,y,card}=auraBounds(s)
  const ring=new Path2D()
  if(card)ring.roundRect(-x,-y,2*x,2*y,42+y-136)
  else ring.ellipse(0,0,x,y,0,0,turn)
  let strength=s.auraPower/100
  const spread=Math.min(s.auraSpread,Math.max(0,(room-7-y)*100/y))
  const rune=new Path2D('M0 -9L4.5 0L0 9L-4.5 0Z')
  function stroke(width:number,color:string,alpha:number){
    c.lineWidth=width
    c.strokeStyle=color
    c.globalAlpha=strength*alpha
    c.stroke(ring)
  }
  function accent(angle:number,distance:number){
    const dx=Math.sin(angle),dy=-Math.cos(angle)
    const f=card?Math.pow(dx**6+dy**6,-1/6):1
    c.translate((x+distance)*dx*f,(y+distance)*dy*f)
  }
  return (time:number,slot:number,opacity=1)=>{
    strength=s.auraPower/100*opacity
    const t=time*s.auraSpeed/100
    const pulse=.5+.5*Math.sin(t*2.6-slot*.5)
    c.save()
    c.lineJoin='round'
    stroke(48,mid,.09)
    stroke(33,mid,.18)
    stroke(19,mid,.32)
    stroke(9,light,.15+.13*pulse)
    stroke(3.5,light,.65+.32*pulse)
    c.fillStyle=light
    if(s.auraStyle==='A'&&spread){
      for(let i=0;i<2;i++){
        const {scale,alpha}=wavePose((t*.42+.22+slot*.137+i*.5)%1,spread)
        c.save()
        c.scale(scale,scale)
        stroke(13/scale,mid,alpha*.24)
        stroke(3.6/scale,light,alpha*.88)
        c.restore()
      }
    }else if(s.auraStyle==='B'){
      for(let i=0;i<12;i++){
        const a=i*turn/12+t*.42
        c.save()
        accent(a,10)
        c.rotate(a)
        c.fill(rune)
        c.restore()
      }
    }else if(s.auraStyle==='C'){
      for(let i=0;i<24;i++){
        const u=(t*.46+i*.618+slot*.37)%1
        const a=(i%2?1:-1)*(.25+2.45*(1-u))
        c.save()
        c.globalAlpha=strength*Math.sin(Math.PI*u)
        accent(a,4+i%14)
        c.beginPath()
        c.arc(0,0,2+i%4,0,turn)
        c.fill()
        c.restore()
      }
    }
    c.restore()
  }
}
