import type {trajectory} from './strike.ts'

type Pen=CanvasRenderingContext2D
type Flight=ReturnType<typeof trajectory>
type Pose=ReturnType<Flight['sample']>

// Two tapered blades follow the actual approach, including a hand-drawn curve.
export function strikeWake(c:Pen,f:Flight,m:Pose){
  if(m.age>=0||m.trail<.01)return
  const {attacker:a,flight,offset,trail}=m
  const r=f.a.r*a.scale
  const length=Math.min(offset+f.a.r*f.hit.params.pull,r*(1.4+trail*2.1))
  if(length<r*.7)return
  const head=flight?.at(offset)??{...a,dx:m.dx,dy:m.dy}
  const tail=flight?.at(offset-length)??{x:a.x-m.dx*length,y:a.y-m.dy*length}
  const light=c.createLinearGradient(head.x,head.y,tail.x,tail.y)
  light.addColorStop(0,'#fffce4')
  light.addColorStop(.31,'#ffd781')
  light.addColorStop(.62,'#ff652c9c')
  light.addColorStop(1,'#ff413000')
  c.save()
  c.fillStyle=light
  c.globalAlpha=Math.min(.88,trail*.8)
  for(const side of [-1,1]){
    c.beginPath()
    for(let i=0;i<=20;i++){
      const t=1-Math.abs(10-i)/10,d=t*length
      const p=flight?.at(offset-d)??{x:a.x-m.dx*d,y:a.y-m.dy*d,dx:m.dx,dy:m.dy}
      const spread=.87-.55*t*t+(i<10?.12:-.12)*Math.sin(t*Math.PI)
      c.lineTo(p.x-p.dy*side*r*spread,p.y+p.dx*side*r*spread)
    }
    c.fill()
  }
  c.restore()
}

// Expand across the contact normal. The centre stays clear for damage badges.
export function strikeWave(c:Pen,f:Flight,m:Pose){
  const u=m.age/190
  if(u<0||u>=1||!f.hit.params.sparks)return
  const k=Math.min(1,f.hit.params.sparks/20)
  const r=Math.min(f.a.r,f.b.r)*(.32+(1.1+k)*u*(2-u))
  const shield=f.hit.material==='shield'
  c.save()
  c.translate(m.point.x,m.point.y)
  c.rotate(Math.atan2(m.ny,m.nx))
  c.globalCompositeOperation='lighter'
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign)
    c.beginPath()
    c.moveTo(-r*.42,r*.35)
    c.quadraticCurveTo(0,r*1.65,r*.42,r*.35)
    c.quadraticCurveTo(0,r*(1.65-.29*(1-u)), -r*.42,r*.35)
    c.fillStyle=shield?'#81edff':'#ffcf78'
    c.globalAlpha=(1-u)*k
    c.fill()
    c.restore()
  }
  c.restore()
}
