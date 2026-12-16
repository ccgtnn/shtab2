import {pigments,type Pigment} from './markArt.ts'
import {outline} from './portrait.ts'
import {geometry,type Geometry} from './geometry.ts'

type Pen=CanvasRenderingContext2D
type Aura={auraColor:Pigment,auraPower:number,auraSpeed:number,auraSpread:number,auraStyle:'A'|'B'|'C'}
const turn=Math.PI*2

export function auraVisible(s:{aura:boolean,silence:string}){
  return s.aura&&s.silence==='off'
}

export function wavePose(phase:number,spread:number){
  return {scale:1+phase*spread/100,alpha:spread&&phase<1?Math.sin(Math.PI*phase)**.8:0}
}

// Wave fronts are painted below the portraits and masked out of other slots.
export function wavePaint(c:Pen,s:Geometry & Aura,room:number){
  const [light,mid]=pigments[s.auraColor]
  const line=outline(s,-9)
  const spread=Math.min(s.auraSpread,Math.max(0,(room-151)*100/145))
  return (seconds:number,slot:number)=>{
    if(!spread)return
    const t=seconds*s.auraSpeed/100*.42+.22+slot*.137
    for(let i=0;i<2;i++){
      const {scale,alpha}=wavePose((t+i*.5)%1,spread)
      c.save()
      c.scale(scale,scale)
      c.strokeStyle=mid
      c.globalAlpha=s.auraPower/100*alpha*.24
      c.lineWidth=13/scale
      c.stroke(line)
      c.strokeStyle=light
      c.globalAlpha=s.auraPower/100*alpha*.88
      c.lineWidth=3.6/scale
      c.stroke(line)
      c.restore()
    }
  }
}

export function auraPaint(c:Pen,s:Geometry & Aura){
  const [light,mid]=pigments[s.auraColor]
  const {rx,ry}=geometry(s)
  const ring=outline(s,-9)
  const strength=s.auraPower/100
  const rune=new Path2D('M0 -8L4 0L0 8L-4 0Z')
  return (time:number,slot:number)=>{
    const t=time*s.auraSpeed/100
    const pulse=.5+.5*Math.sin(t*2.6-slot*.5)
    c.save()
    c.lineJoin='round'
    c.strokeStyle=mid
    c.globalAlpha=strength*.55
    c.lineWidth=17
    c.stroke(ring)
    c.globalAlpha=strength*(.74+.26*pulse)
    c.strokeStyle=light
    c.lineWidth=4
    c.stroke(ring)
    c.fillStyle=light
    if(s.auraStyle==='B'){
      for(let i=0;i<12;i++){
        const a=i*turn/12+t*.42
        c.save()
        c.translate((rx+19)*Math.sin(a),-(ry+19)*Math.cos(a))
        c.rotate(a)
        c.fill(rune)
        c.restore()
      }
    }else if(s.auraStyle==='C'){
      for(let i=0;i<24;i++){
        const u=(t*.46+i*.618+slot*.37)%1
        const a=(i%2?1:-1)*(.25+2.45*(1-u))
        c.globalAlpha=strength*Math.sin(Math.PI*u)
        c.beginPath()
        c.arc((rx+13+i%10)*Math.sin(a),-(ry+13+i%10)*Math.cos(a),2+i%4,0,turn)
        c.fill()
      }
    }
    c.restore()
    return s.auraSpeed>0
  }
}
