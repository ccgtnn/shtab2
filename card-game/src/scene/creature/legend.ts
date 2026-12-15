import {geometry,ornament,type Geometry,type Ornament} from './geometry.ts'
import {outline} from './portrait.ts'
import {gold,metal} from '../statPaint.ts'

export type Legend=Ornament & {
  legend:boolean,legendStyle:'L1'|'L2'|'L3',legendAnimate:boolean,
  goldWidth:number,goldGlow:number,glint:number,goldSpeed:number
}
type Frame=Geometry & Legend & {side:'ally'|'enemy'}
type Context=CanvasRenderingContext2D

// Add metal outside the portrait. Keep a narrow strip of the chosen base material.
function band(s:Frame){
  const {width,rx,ry}=geometry(s)
  const inner=width*.14
  const outer=Math.min(21,inner+({L1:10,L2:15,L3:13})[s.legendStyle]*s.goldWidth/100)
  return {inner,outer,mid:(outer+inner)/2,rx,ry}
}

function facets(c:Context,x:number){
  c.save()
  c.translate(x,0)
  const wing=new Path2D('M-6 -49 L8 -19 14 0 6 23 -6 40 -1 0Z')
  c.lineWidth=2
  c.strokeStyle='#ffe58b'
  c.fillStyle=metal(c,32,gold)
  c.fill(wing)
  c.stroke(wing)
  c.fillStyle='#66300c'
  c.fill(new Path2D('M0 -22 L10 0 0 18 -4 0Z'))
  c.fillStyle='#ffdd74'
  c.fill(new Path2D('M1 -14 L7 0 1 9Z'))
  c.restore()
}

function light(c:Context,x:number,y:number,r:number,alpha:number){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#fffad8')
  g.addColorStop(.4,'#ffc12d99')
  g.addColorStop(1,'#ffa51700')
  c.save()
  c.globalAlpha*=Math.min(1,alpha)
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
  c.restore()
}

export function legendFrame(c:Context,s:Frame,image:HTMLImageElement){
  const {inner,outer,mid,ry,rx}=band(s)
  const precious=s.legendStyle==='L2',rift=s.legendStyle==='L3'
  const jewel=ornament(s)
  c.save()
  function line(offset:number,width:number,ink:string|CanvasGradient){
    c.lineWidth=width
    c.strokeStyle=ink
    c.stroke(outline(s,-offset))
  }
  c.shadowColor='#ffae25'
  c.shadowBlur=s.goldGlow*.22
  line(mid,outer-inner+3,'#3c1c08')
  c.shadowBlur=0
  line(mid,outer-inner,metal(c,ry,rift?
    ['#ffdb70','#694218','#201017','#97521b','#221529']:
    ['#fff7b6','#e69b34','#79400b','#ffde74','#9e5015','#ffe596']))
  line(outer-1,2.5,metal(c,ry,gold))
  line(inner+1,2,'#ffe691')
  if(precious){
    line(mid,5,'#77370e')
    c.setLineDash([2,5])
    line(mid,4,'#ffdd82')
    c.setLineDash([])
    for(const sign of [-1,1]){
      c.save()
      c.scale(sign,1)
      facets(c,rx+Math.min(8,mid))
      c.restore()
    }
  }
  if(rift){
    line(mid,3.5,'#ac68ff')
    c.setLineDash([24,8,6,8])
    line(mid,(outer-inner)*.82,'#402137')
    line(outer-1,3,'#fff08e')
    c.setLineDash([])
  }
  // Team enamel remains visible against both bright and dark gold.
  line(-geometry(s).width*.22,4,s.side==='ally'?'#63f5ee':'#ff8846')
  const {x,y,w,h}=jewel
  if(precious||rift)light(c,x,y,h*.88,s.goldGlow/130)
  c.drawImage(image,x-w/2,y-h/2,w,h)
  c.restore()
}

export function animates(s:Legend){
  return s.legend&&s.legendAnimate&&s.goldSpeed>0&&
    (s.glint>0||(s.legendStyle!=='L1'&&s.goldGlow>0))
}

export function legendLight(c:Context,s:Frame,phase:number){
  const t=phase*s.goldSpeed/100
  const {mid,rx,ry}=band(s)
  const {x,y,h}=ornament(s)
  const pulse=(1+Math.sin(t*2.2))/2
  c.save()
  c.globalCompositeOperation='lighter'
  if(s.legendStyle!=='L1')light(c,x,y,h*.48,pulse*s.goldGlow/220)
  c.globalAlpha=s.glint/100
  if(s.legendStyle==='L3'){
    // Sweep a light sector along the actual outline, including rounded corners.
    const angle=t*.74
    const radius=Math.hypot(rx,ry)+30
    c.save()
    c.beginPath()
    c.moveTo(0,0)
    c.arc(0,0,radius,angle-.45,angle)
    c.closePath()
    c.clip()
    c.strokeStyle='#ffda78'
    c.lineWidth=5
    c.shadowColor='#ffac1b'
    c.shadowBlur=12
    c.stroke(outline(s,-mid))
    c.restore()
  }else{
    const progress=t%4
    if(progress<1){
      const pos=(progress*2-1)*(rx+50)
      const g=c.createLinearGradient(pos-36,0,pos+36,0)
      g.addColorStop(0,'#ffffce00')
      g.addColorStop(.5,'#ffffe4')
      g.addColorStop(1,'#ffffce00')
      c.strokeStyle=g
      c.lineWidth=5
      c.stroke(outline(s,-mid))
    }
  }
  light(c,x-h*.07,y-h*.18,h*.21,pulse**5)
  c.restore()
}
