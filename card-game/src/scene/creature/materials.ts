import {metal,steel} from '../statPaint.ts'
import {geometry,type Geometry} from './geometry.ts'
import {outline} from './portrait.ts'

type Context=CanvasRenderingContext2D
type Frame=Geometry & {side:'ally'|'enemy',glow:number,motion:number,legend:boolean}
const accent=(s:Frame)=>s.side==='ally'?'#71e6d9':'#f3bd72'

export function material(c:Context,s:Frame){
  const {width,ry}=geometry(s)
  const color=accent(s)
  c.save()
  c.lineWidth=width
  c.strokeStyle=color
  const rim=outline(s)
  if(s.frame!=='A'){
    c.shadowColor=color
    c.shadowBlur=s.glow*.24
    c.stroke(rim)
    c.shadowBlur=0
    const alloy=s.frame==='B'?steel:s.frame==='C'?['#eeffff','#91acc9','#2a385b','#d7ebff','#415c75']:['#acb0ff','#422b67','#100f28','#7555cb','#231334']
    c.strokeStyle=metal(c,ry,alloy)
    c.stroke(rim)
    c.lineWidth=1.8
    c.strokeStyle='#121121'
    c.stroke(outline(s,width/2))
    c.stroke(outline(s,-width/2))
    c.strokeStyle=color
    c.lineWidth=s.frame==='B'?2.5:3.5
    c.stroke(outline(s,width*.31))
    if(s.frame==='C'){
      c.lineWidth=width*.25
      c.strokeStyle='#263047'
      c.setLineDash([2,5])
      c.stroke(outline(s,-width*.14))
      c.setLineDash([])
      if(!s.legend)for(const x of [-26,0,26]){
        c.save()
        c.translate(x,-ry+(x&&s.shape!=='card'?4:0))
        c.scale(x ? .7 : 1,x ? .7 : 1)
        const gem=new Path2D('M0 -16 L11 0 0 16 -11 0Z')
        c.fillStyle=metal(c,14,['#fff',color,'#152039'])
        c.fill(gem)
        c.lineWidth=3
        c.strokeStyle=metal(c,15,steel)
        c.stroke(gem)
        c.fillStyle='#ffffff88'
        c.fill(new Path2D('M0 -13 L0 4 -7 0Z'))
        c.restore()
      }
    }
    if(s.frame==='D'){
      c.lineWidth=3
      c.strokeStyle='#cbc0ff'
      c.setLineDash([22,6,3,6])
      c.stroke(outline(s,-width*.22))
    }
  }else c.stroke(rim)
  c.restore()
}

export function energy(c:Context,s:Frame,t:number){
  c.save()
  c.globalAlpha=s.motion/100*(.77+.22*Math.sin(2*t))
  c.setLineDash([4,9,34,130])
  c.lineDashOffset=-t*38
  c.lineCap='round'
  c.lineWidth=4
  c.shadowBlur=s.glow*.18
  c.shadowColor=accent(s)
  c.strokeStyle='#f1ffff'
  c.stroke(outline(s))
  c.restore()
}
