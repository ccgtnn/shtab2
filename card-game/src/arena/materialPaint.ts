import type {materialFrame} from '../animation/materialFrame.ts'

type Frame=NonNullable<ReturnType<typeof materialFrame>>
export function materialPaint(style:CSSStyleDeclaration,p?:Frame,amber=false){
  if(!p){
    style.maskImage=''
    style.filter=''
    return
  }
  style.maskImage='linear-gradient(166deg,transparent '+p.reveal+'%,black '+(p.reveal+21)+'%)'
  style.filter='brightness('+(1+p.light*.75)+') drop-shadow(0 0 '+(8*p.light)+'px '+(amber?'#ffb442':'#79edff')+')'
}

export function sparks(c:CanvasRenderingContext2D,p:Frame,amber=false){
  if(!p.alpha)return
  c.save()
  c.globalCompositeOperation='lighter'
  c.translate(p.x,p.y)
  const w=p.width,h=p.height
  const haze=c.createRadialGradient(0,0,0,0,0,h*.72)
  haze.addColorStop(0,amber?'#ffcf64':'#89eaff')
  haze.addColorStop(.68,amber?'#e97b0b88':'#5da1ff88')
  haze.addColorStop(1,amber?'#90370900':'#834dff00')
  c.globalAlpha=p.light*p.alpha
  c.fillStyle=haze
  c.fillRect(-h,-h,h*2,h*2)
  for(let i=0;i<32;i++){
    const a=i*2.4,r=(i%7)/7
    const x=Math.cos(a)*w*(.48+.19*r)
    const y=h*(p.reveal/100-.54+.22*Math.sin(a)-.28*r)
    const s=(.012+.02*r)*w
    c.globalAlpha=p.alpha*p.light*(.55+.45*Math.sin(i+p.reveal*.19))
    c.fillStyle=i%3?(amber?'#ffb12e':'#adfaff'):'#ffe7ae'
    c.beginPath();c.moveTo(x,y-s*2);c.lineTo(x+s,y);c.lineTo(x,y+s*2);c.lineTo(x-s,y);c.fill()
  }
  c.restore()
}
