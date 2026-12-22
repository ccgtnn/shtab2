import {shelfRows} from '../animation/handShelf.ts'
import type {Box} from '../animation/handLayout.ts'

type Pen=CanvasRenderingContext2D
function finial(c:Pen,x:number,y:number,r:number){
  c.save()
  c.translate(x,y)
  c.scale(r,r)
  c.lineWidth=.095
  c.strokeStyle='#dcbd83'
  c.fillStyle='#0a1426'
  const frame=new Path2D('M0 -2.5 L.24 -.92 L.8 0 L.24 .92 L0 2.5 L-.24 .92 L-.8 0 L-.24 -.92Z')
  c.fill(frame);c.stroke(frame)
  const gem=new Path2D('M0 -.82 L.44 0 L0 .82 L-.44 0Z')
  c.shadowColor='#35caff';c.shadowBlur=7
  c.fillStyle='#3185a7';c.fill(gem)
  c.fillStyle='#c0ffff';c.fill(new Path2D('M0 -.82 L0 .12 L-.44 0Z'))
  c.restore()
}

// Draw once on the board layer. Each occupied row has its own brass lip.
export function handShelf(c:Pen,cards:readonly Box[],width:number){
  for(const row of shelfRows(cards,width)){
    const w=row.right-row.left,h=row.bottom-row.rim
    const cut=Math.min(16,h*.14)
    c.save()
    c.translate(row.left,row.rim)
    const body=new Path2D()
    body.moveTo(cut,0);body.lineTo(w-cut,0);body.lineTo(w,cut)
    body.lineTo(w,h-cut);body.lineTo(w-cut,h);body.lineTo(cut,h)
    body.lineTo(0,h-cut);body.lineTo(0,cut);body.closePath()
    const fill=c.createLinearGradient(0,0,0,h)
    ;['#45627d','#152841','#0d182b','#080f20','#243351'].forEach((v,i)=>fill.addColorStop([0,.08,.35,.92,1][i],v))
    c.fillStyle=fill
    c.shadowColor='#000d';c.shadowBlur=10;c.fill(body);c.shadowBlur=0
    c.strokeStyle='#96754b';c.lineWidth=1.6;c.stroke(body)
    c.clip(body)
    c.strokeStyle='#8ba6cd21';c.lineWidth=.8;c.beginPath()
    for(let i=-h;i<w+h;i+=12){
      c.moveTo(i,0);c.lineTo(i+h,h)
      c.moveTo(i,0);c.lineTo(i-h,h)
    }
    c.stroke()
    const brass=c.createLinearGradient(0,0,w,0)
    ;['#80552e','#ffde9c','#a77845','#fff2bf','#a77845','#ffde9c','#80552e'].forEach((v,i)=>brass.addColorStop(i/6,v))
    c.strokeStyle=brass;c.lineWidth=5;c.stroke(body)
    c.translate(w/2,h/2)
    c.scale((w-9)/w,(h-9)/h)
    c.translate(-w/2,-h/2)
    c.lineWidth=.9;c.stroke(body)
    c.restore()
    const edge=Math.min(cards[0].width*.21,26)
    if(edge>8){
      finial(c,row.left+edge,row.rim+h/2,edge*.5)
      finial(c,row.right-edge,row.rim+h/2,edge*.5)
    }
  }
}
