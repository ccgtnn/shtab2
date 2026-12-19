import {glyph} from './abilityGlyphs.ts'
import type {ActionFx} from '../domain/actionFx.ts'
import type {Circle} from './aim.ts'

export function drawAction(c:CanvasRenderingContext2D,fx:ActionFx,a:Circle,b:Circle,elapsed:number){
  if(!a||!b||elapsed<0||elapsed>=fx.ms+400)return
  const t=Math.min(1,elapsed/fx.ms),end=Math.max(0,(elapsed-fx.ms)/400)
  const r=b.r,ice=fx.visual==='ice',color=fx.color
  c.save()
  c.globalCompositeOperation='lighter'
  function light(x:number,y:number,size:number,alpha:number){
    const g=c.createRadialGradient(x,y,0,x,y,size)
    g.addColorStop(0,'#fffde7');g.addColorStop(.24,color);g.addColorStop(1,color+'00')
    c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2)
  }
  function ring(size:number,alpha:number){
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=r*.048
    c.beginPath();c.arc(b.x,b.y,size,0,Math.PI*2);c.stroke()
  }
  if(fx.visual!=='fire'&&fx.visual!=='ice'&&fx.visual!=='heal'){
    glyph(c,fx,a,b,t,end)
  }else if(fx.visual==='heal'){
    const opacity=(1-end)*Math.min(1,t*6)
    light(b.x,b.y,1.55*r,.37*opacity)
    ring(r*(.75+.18*t),opacity*.77)
    for(let i=0;i<15;i++){
      const f=(t*.94+i*.618)%1,x=b.x+Math.sin(i*7.3)*r*.86,y=b.y+r*(1.05-2.3*f)
      const k=opacity*Math.sin(Math.PI*f),s=r*(i%3?.056:.12)
      light(x,y,2*s,k)
      c.fillStyle=color;c.fillRect(x-s,y-s*.21,s*2,s*.42);c.fillRect(x-s*.21,y-s,s*.42,s*2)
    }
  }else if(t<1){
    const dx=b.x-a.x,dy=b.y-a.y
    const path=(u:number)=>({x:a.x+dx*u+dy*.4*u*(1-u),y:a.y+dy*u-dx*.4*u*(1-u)})
    for(let i=24;i>=0;i--){
      const u=t-i*.013
      if(u<0)continue
      const p=path(u),k=1-i/25
      light(p.x,p.y,r*(.09+.34*k),.12+.22*k)
      if(i%2===0)light(p.x+Math.sin(i*32+t*13)*r*.28,p.y+Math.cos(i+t*21)*r*.22,r*.07,k)
    }
    const p=path(t)
    light(p.x,p.y,r*.76,.65)
    c.translate(p.x,p.y);c.rotate(Math.atan2(dy-dx*.4*(1-2*t),dx+dy*.4*(1-2*t)))
    if(ice){
      for(const side of [-1,1]){
        c.fillStyle=side===1?color:'#ecffff';c.globalAlpha=.92
        c.beginPath();c.moveTo(-.48*r,0);c.lineTo(-.15*r,side*.19*r);c.lineTo(.53*r,0);c.fill()
      }
    }else light(0,0,r*.38,1)
  }else{
    light(b.x,b.y,r*(1+end),1-end)
    ring((.25+end)*r,1-end)
    for(let i=0;i<24;i++){
      const angle=i*2.4,d=r*(.2+end*(.8+i%5*.29))
      light(b.x+Math.cos(angle)*d,b.y+Math.sin(angle)*d,r*.12,1-end)
    }
  }
  c.restore()
}
