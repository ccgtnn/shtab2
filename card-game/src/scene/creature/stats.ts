import {fitInk,healthColor,type Badge} from '../statLayout.ts'
import {gold,metal,paintStats,steel} from '../statPaint.ts'
import {discBase} from '../tokenCanvas.ts'
import {layout,type Numbers,type Geometry} from './geometry.ts'

const symbols={
  attack:'M-95 93 L-70 35 -96 5 -74 -17 -52 0 30 -82 98 -97 81 -29 0 52 17 74 -5 96 -35 70Z',
  hp:'M0 96 C-163 -19 -84 -132 0 -64 C84 -132 163 -19 0 96Z',
  armor:'M0 -98 L94 -70 Q96 53 0 98 Q-96 53 -94 -70Z',
}
const colors={attack:'#a2520e',hp:'#a8263b',armor:'#364963'}

function emblem(c:CanvasRenderingContext2D,{kind,w,h}:Badge){
  c.save()
  c.scale(w/100,h/100)
  c.lineJoin='round'
  c.lineWidth=9
  const path=new Path2D(symbols[kind])
  c.strokeStyle='#100e17'
  c.stroke(path)
  c.lineWidth=6
  c.strokeStyle=metal(c,95,kind==='armor'?steel:gold)
  c.fillStyle=metal(c,95,[kind==='hp'?'#ff7774':kind==='attack'?'#ffcb56':'#accbe2',colors[kind],'#190e21'])
  c.fill(path)
  c.stroke(path)
  c.restore()
}

export function stats(c:CanvasRenderingContext2D,s:Geometry & Numbers){
  const badges=layout(s)
  if(s.style==='B')return paintStats(c,s,gold,.125,true,badges)
  for(const b of badges){
    const {kind,x,y,w,h,value}=b
    c.save()
    c.translate(x,y)
    if(s.style==='A'){
      c.save()
      c.scale(w/53.5,h/53.5)
      c.translate(-56,-56)
      discBase(c,colors[kind])
      c.restore()
    }else emblem(c,b)
    c.font='bold 100px Georgia, serif'
    c.textAlign='left'
    c.textBaseline='alphabetic'
    const text=String(value)
    const ink=fitInk(c.measureText(text),w*1.61*Math.min(1,s.digits/100),h*s.digits/100)
    c.scale(ink.scale,ink.scale)
    c.lineJoin='round'
    c.strokeStyle='#0e0914'
    c.lineWidth=10
    c.strokeText(text,ink.x,ink.y)
    c.fillStyle=kind==='hp'?healthColor(value,s.baseHP):kind==='attack'&&s.enhanced?'#62ff91':'#fff'
    c.fillText(text,ink.x,ink.y)
    c.restore()
  }
}
