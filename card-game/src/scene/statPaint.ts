import {badges,healthColor,fitInk,type Stats} from './statLayout.ts'

type Context=CanvasRenderingContext2D
export function metal(c:Context,r:number,colors:readonly string[]){
  const g=c.createLinearGradient(-r*.42,-r,r*.42,r)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}

export const steel=['#fffef1','#8594a6','#273344','#c6deec','#566275']
export const gold=['#fff7c1','#dda550','#72401a','#ffd87c','#9c5924']

// Local origin is the token pivot. No dependency on portraits or game rules.
export function paintStats(c:Context,s:Stats,rim:readonly string[],edge:number,showHealth=true,layout=badges(s)){
  for(const {kind,value,x,y,w,h} of layout){
    if(!showHealth&&kind==='hp')continue
    c.save()
    c.translate(x,y)
    const shield=kind==='armor'
    const path=new Path2D()
    if(shield){
      path.moveTo(0,-h)
      path.lineTo(w,-.76*h)
      path.bezierCurveTo(w,.32*h,w*.78,.66*h,0,h)
      path.bezierCurveTo(-w*.78,.66*h,-w,.32*h,-w,-.76*h)
      path.closePath()
    }else path.arc(0,0,w,0,2*Math.PI)
    c.shadowColor='#000d'
    c.shadowBlur=6
    c.fillStyle=metal(c,h,shield?steel:rim)
    c.fill(path)
    c.shadowBlur=0
    c.strokeStyle='#100e14'
    c.lineWidth=2
    c.stroke(path)
    c.save()
    c.scale(1-edge,1-edge)
    const g=c.createRadialGradient(-.23*w,-.45*h,0,0,0,h)
    const colors=shield?['#778fa9','#34475e','#101726']:
      kind==='hp'?['#f45858','#ab1736','#4c071f']:['#ffbe46','#b75c0b','#542003']
    colors.forEach((color,i)=>g.addColorStop(i/2,color))
    c.fillStyle=g
    c.fill(path)
    c.stroke(path)
    c.restore()
    c.font='bold 100px Georgia, serif'
    c.textAlign='left'
    c.textBaseline='alphabetic'
    const text=String(value)
    const ink=fitInk(c.measureText(text),w*(shield?1.43:1.53)*Math.min(1,s.digits/100),h*Math.min(1.05,.91*s.digits/100))
    c.translate(0,shield?-h*.09:0)
    c.scale(ink.scale,ink.scale)
    c.lineJoin='round'
    c.lineWidth=7
    const wounded=kind==='hp'&&value<s.baseHP
    c.strokeStyle=wounded?'#050107':'#180e16'
    if(wounded){
      c.shadowColor='#000'
      c.shadowBlur=4
    }
    c.strokeText(text,ink.x,ink.y)
    c.shadowBlur=0
    c.fillStyle=kind==='hp'?healthColor(value,s.baseHP):kind==='attack'&&s.enhanced?'#62ff91':'#fffdf3'
    c.fillText(text,ink.x,ink.y)
    c.restore()
  }
}
