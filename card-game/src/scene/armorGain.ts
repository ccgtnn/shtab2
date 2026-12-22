import {armorFrame} from '../animation/armorFrame.ts'
import {badges,type Stats} from './statLayout.ts'
import {paintStats,steel} from './statPaint.ts'

type Gain={age:number,amount:number}
export function armorGain(c:CanvasRenderingContext2D,s:Stats,edge:number,gain:Gain){
  const {value,lift,scale,flash}=armorFrame(gain.age,s.armor,gain.amount)
  const b=badges({...s,armor:Math.max(1,value)}).find(b=>b.kind==='armor')
  if(!b||!scale)return
  c.save()
  c.translate(b.x,b.y-b.h*1.22*lift)
  c.scale(scale,scale)
  if(flash){
    const r=b.h*1.55
    const glow=c.createRadialGradient(0,0,0,0,0,r)
    glow.addColorStop(0,'#ffffff')
    glow.addColorStop(.62,'#a1e1ffbd')
    glow.addColorStop(1,'#83daff00')
    c.save()
    c.fillStyle=glow
    c.globalAlpha*=flash
    c.fillRect(-r,-r,r*2,r*2)
    c.restore()
  }
  paintStats(c,s,steel,edge,false,[{...b,x:0,y:0,value}])
  c.restore()
}
