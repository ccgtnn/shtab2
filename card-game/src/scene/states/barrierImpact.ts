import {barrierWave,projectCell} from '../../animation/barrierWave.ts'
import type {Contact} from '../../animation/shieldImpact.ts'
import {halo} from '../../summon/effects.ts'
import {tau,type Pen} from '../../summon/stage.ts'

// Shared cells in contact coordinates. Only their brightness changes per frame.
function lattice(){
  const cells=[]
  const size=20,spacing=Math.sqrt(3)*size
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const x=i*1.5*size,y=(j+(i%2)*.5)*spacing
    if(Math.hypot(x,y)>148)continue
    const path=new Path2D()
    for(let k=0;k<6;k++){
      const a=k*tau/6,p=projectCell(x+size*Math.cos(a),y+size*Math.sin(a))
      path.lineTo(p.x,p.y)
    }
    path.closePath()
    const point=projectCell(x,y)
    cells.push({path,phase:Math.acos(point.x/118)})
  }
  return cells
}
let mesh:ReturnType<typeof lattice>|undefined

export function barrierImpact(c:Pen,block:Contact,power:number){
  const frame=barrierWave(block.age)
  if(!frame)return
  const {x,height,theta,alpha,flash}=frame
  const strength=c.globalAlpha*alpha*power
  c.save()
  c.rotate(block.angle)
  c.lineJoin='round';c.lineCap='round'
  c.globalCompositeOperation='lighter'
  for(const {path,phase} of mesh??=lattice()){
    const delta=theta-phase
    const intensity=Math.exp(-delta*delta*(delta<0?10:3))
    if(intensity<.018)continue
    c.globalAlpha=strength*intensity
    c.fillStyle=delta>0?'#2254fc42':'#7535ff88'
    c.fill(path)
    c.strokeStyle='#73eaffd0';c.lineWidth=1.65;c.stroke(path)
  }
  c.globalAlpha=strength
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign)
    const arc=new Path2D()
    arc.arc(0,0,120,Math.max(0,theta-.85),theta+.015)
    for(const [width,color] of [[22,'#4912f557'],[10,'#368dffbf'],[3,'#efffff']] as const){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(arc)
    }
    halo(c,x,height,46,'#338fff',.93)
    halo(c,x,height,18,'#b5ffff',.9)
    c.restore()
  }
  // The projected rim converges behind the portrait without breaking.
  const chord=new Path2D()
  chord.moveTo(x,-height)
  chord.bezierCurveTo(x*.68,-height*.55,x*.68,height*.55,x,height)
  c.strokeStyle='#4336ff4a';c.lineWidth=15;c.stroke(chord)
  c.strokeStyle='#a7faffc9';c.lineWidth=2.5;c.stroke(chord)
  if(flash){
    halo(c,113,0,86,'#7a24ff',flash)
    halo(c,113,0,44,'#a7ffff',flash)
    c.globalAlpha*=flash
    c.fillStyle='#edffff'
    c.beginPath();c.moveTo(111,-88);c.lineTo(117,-5);c.lineTo(157,0)
    c.lineTo(117,5);c.lineTo(111,88);c.lineTo(105,5);c.lineTo(67,0)
    c.lineTo(105,-5);c.fill()
  }
  c.restore()
}
