import {fan,frostTail,type Cast} from '../animation/frost.ts'
import {noise,tau,type Pen} from '../summon/stage.ts'
import type {Circle} from './aim.ts'
import {unit,line,ribbon,sigil,mist,motes,spear,fracture} from './frostArt.ts'
import {glow,burst} from './iceArt.ts'

type Row={x:number,y:number,rx:number,ry:number,r:number}
function crest(c:Pen,s:Cast,a:Circle,b:Row,u:number,aimRow:boolean){
  const p=unit((u-.18)/.82),{r}=b
  // Align with the target row even when its center is offset.
  const center=aimRow?a.x+(b.x-a.x)*p:a.x
  const width=aimRow?b.rx:b.rx+Math.abs(a.x-b.x)
  const y=a.y+(b.y-a.y)*p
  const span=width*(.04+.96*Math.sin(p*Math.PI/2))
  const edge=(k:number)=>y+k*k*r*.81*Math.sin(p*Math.PI)+r*.045*Math.sin(18*k+u*11)
  const veil=c.createLinearGradient(0,y-r*.4,0,y+2*r)
  veil.addColorStop(0,'#c6ffff77');veil.addColorStop(.23,'#2eafffc0')
  veil.addColorStop(.55,'#3848e863');veil.addColorStop(1,'#562bcc00')
  const path=new Path2D()
  for(let j=-48;j<=48;j++){
    const k=j/48,x=center+k*span
    path.lineTo(x,edge(k))
  }
  const fill=new Path2D(path)
  fill.lineTo(center+span*.68,y+2*r);fill.lineTo(center-span*.68,y+2*r)
  c.fillStyle=veil;c.fill(fill)
  const n=Math.ceil((width/r)*2.6*s.density/100)
  for(let i=-n;i<=n;i++){
    const k=i/n,v=noise(i+150)
    const x=center+k*span,h=edge(k)
    c.save();c.globalAlpha*=unit(p*4)*(.5+v*.48)
    spear(c,x,h,k*.49+.14*Math.cos(i*7),r*(.21+v*.79)*(.5+p*.5)*Math.sqrt(s.intensity/100),r*(.09+.15*v))
    c.restore()
    if(i%3===0)mist(c,i+2*n,x,h+r*.56,r*3,r*1.95,.36*unit(p*3))
  }
  ribbon(c,path,r)
  for(let i=0;i<s.density*1.1;i++){
    const k=noise(19+i)*2-1,f=(u*2+noise(i))%1
    const x=center+k*span,y=edge(k)+r*(f*1.8-.48)
    c.fillStyle=i%2?'#6cfbff':'#f3ffff'
    c.fillRect(x,y,1+noise(i+3)*1.3,r*.13*(1-f)+1)
  }
}

function storm(c:Pen,s:Cast,b:Row,u:number){
  const {x,y,r}=b
  const rx=b.rx*(1.12-.26*unit(u)),ry=b.ry*1.24
  const turn=u*tau
  c.save();c.globalAlpha*=unit((u-.08)*4)
  for(let j=0;j<12;j++){
    const a=turn*.52+j*tau/12
    mist(c,j,x+rx*.74*Math.cos(a),y+ry*.73*Math.sin(a),r*4.6,r*2.4,.35)
  }
  c.save()
  for(let j=0;j<8;j++){
    const a=turn*(j%2?1.27:.89)+j*tau/8
    const path=new Path2D()
    for(let i=0;i<=42;i++){
      const t=i/42,angle=a-t*(1.4+noise(j)*1.7),d=.53+.63*t+.06*Math.sin(angle*4)
      path.lineTo(x+rx*d*Math.cos(angle),y+ry*d*Math.sin(angle)+r*.32*Math.cos(angle*2))
    }
    line(c,path,r*.29,'#397bee1c')
    line(c,path,r*.095,'#64dfff39')
    line(c,path,1+j%3*.47,j%2?'#abffff9c':'#6095ffc0')
  }
  for(let i=0;i<s.density*1.85;i++){
    const d=.25+noise(i+25)*1.03,a=noise(i+50)*tau+turn*(.7+noise(i+9)*1.08)
    const px=x+rx*d*Math.cos(a),py=y+ry*d*Math.sin(a)+r*.45*Math.sin(2*a)
    const scale=r*(.07+.16*noise(i+85))
    if(i%11===0)sigil(c,px,py,scale,a)
    else{
      c.beginPath();c.moveTo(px,py)
      c.lineTo(px+Math.sin(a)*scale*1.6,py-Math.cos(a)*scale*.53)
      c.lineWidth=1+noise(i);c.strokeStyle=i%3?'#9bfaffbb':'#fbffff';c.stroke()
    }
  }
  c.restore()
  c.restore()
}

function volley(c:Pen,s:Cast,a:Circle,row:Circle[],u:number){
  const p=unit((u-.21)/.79),n=row.length
  for(let i=0;i<n;i++){
    const b=row[i],r=Math.min(a.r,b.r)
    const at=(t:number)=>fan(a,b,i,n,t)
    const head=at(p),lead=at(p+.01)
    const direction=Math.atan2(lead.y-head.y,lead.x-head.x)+Math.PI/2
    for(const sign of [0,-1,1]){
      const path=new Path2D()
      for(let j=0;j<=25;j++){
        const k=j/25,q=at(Math.max(0,p-k*.56))
        const spread=sign*Math.sin(k*13+u*9)*r*k*.41
        path.lineTo(q.x+Math.cos(direction)*spread,q.y+Math.sin(direction)*spread)
      }
      if(sign)line(c,path,1.2,'#9bffffad')
      else ribbon(c,path,r*.62)
    }
    glow(c,head.x,head.y,r*.65)
    spear(c,head.x,head.y,direction,r*.78,r*.21)
    motes(c,head.x,head.y,r*.64,s.elapsed,Math.floor(s.density*.16))
  }
}

export function drawFrost(c:Pen,s:Cast,points:Circle[],w:number,h:number,aimRow=false){
  const a=typeof s.from==='number'?points[s.from]:s.from,row=s.targets.map(id=>points[id])
  const left=Math.min(...row.map(b=>b.x-b.r)),right=Math.max(...row.map(b=>b.x+b.r))
  const top=Math.min(...row.map(b=>b.y-b.r)),bottom=Math.max(...row.map(b=>b.y+b.r))
  const b={x:(left+right)/2,y:(top+bottom)/2,rx:(right-left)/2,ry:(bottom-top)/2,r:row[0].r}
  const u=s.elapsed/s.flightMs,age=s.elapsed-s.flightMs
  const gain=Math.sqrt(s.intensity/100)
  if(age>frostTail)return
  c.save()
  c.globalAlpha=unit(u*6)*unit(1-age/frostTail)*unit(s.intensity/100)
  c.fillStyle='#020c2d73';c.fillRect(0,0,w,h)
  c.lineCap='round';c.lineJoin='round'
  if(age<250){
    c.save();c.globalAlpha*=unit(1-age/250)
    const radius=a.r*(.38+1.05*unit(u*4))*gain
    glow(c,a.x,a.y,radius*1.5)
    sigil(c,a.x,a.y,radius,u*.95)
    motes(c,a.x,a.y,radius,s.elapsed,s.density*.35)
    if(s.variant==='wave'){
      if(b.y>a.y){
        c.save();c.translate(0,h);c.scale(1,-1)
        crest(c,s,{...a,y:h-a.y},{...b,y:h-b.y},u,aimRow)
        c.restore()
      }else crest(c,s,a,b,u,aimRow)
    }
    if(s.variant==='blizzard')storm(c,s,b,u)
    if(s.variant==='volley')volley(c,s,a,row,u)
    c.restore()
  }
  if(age>=0)for(const [i,q] of row.entries()){
    if(age<430)burst(c,{...q,r:q.r*gain},age/430)
    if(age<610)fracture(c,q,i,age/610)
    mist(c,i,q.x,q.y-age*.036,q.r*3,q.r*2,.45)
    motes(c,q.x,q.y,q.r,age+i*37,s.density*.28)
  }
  c.restore()
}
