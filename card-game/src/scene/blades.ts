import {echoPose,flight,orbit,ease,clamp,type Blade} from '../animation/blades.ts'
import type {Circle} from './aim.ts'
import {type Pen,type Atlas,sprite,impact,glow,parchment} from './amber.ts'

function sand(c:Pen,art:Atlas,t:number,p:Circle,to:{x:number,y:number},face:HTMLImageElement){
  const end={x:(to.x-p.x)/p.r,y:(to.y-p.y)/p.r}
  const zero={x:0,y:0}
  // Peel the portrait away in small fragments, from the upper rim to the base.
  for(let i=0;i<400;i++){
    const x=(i%20-9.5)/10,y=(Math.floor(i/20)-9.5)/10
    if(x*x+y*y>.94)continue
    const u=clamp((t-.085*(1+y)-.007*(i%13))/.28)
    if(u>=1)continue
    c.save();c.globalAlpha*=(1-u*u)*.94
    c.translate(x+u*u*(.36+Math.cos(i)),y-u*u*(1.45+Math.sin(i)))
    c.rotate(u*u*Math.sin(i)*3);c.scale(1-u*u,1-u*u)
    if(u>.1){
      c.beginPath();c.moveTo(-.05,-.05);c.lineTo(.05,-.034);c.lineTo(.014,.05);c.lineTo(-.05,.021);c.clip()
    }
    c.drawImage(face,i%20*face.width/20,Math.floor(i/20)*face.height/20,
      face.width/20,face.height/20,-.052,-.052,.104,.104)
    c.restore()
  }
  sprite(c,art,'smoke',0,0,4*(1-ease((t-.21)/.43)),-t*.94)
  for(let i=9;i>=0;i--){
    const u=clamp((t-.17-i*.022)/.57)
    if(u<=0||u>=1)continue
    const q=flight(u,zero,end,1.25)
    sprite(c,art,'smoke',q.x,q.y,1.56-i*.092,u*3.64,.3*Math.sin(Math.PI*u))
  }
  c.save();c.globalCompositeOperation='lighter'
  for(let i=0;i<185;i++){
    const u=clamp(1.48*t-(i%37)*.013),a=i*2.4
    const r=(i%13)/13*((1-u)**3+.18*Math.sin(Math.PI*u))
    const q=flight(u,zero,end,1.27+.34*Math.sin(i*.51))
    c.fillStyle=i%3?'#dca461':'#ffe4a2'
    c.beginPath();c.arc(q.x+r*Math.cos(a+u*6),q.y+r*Math.sin(a+u*6),(.009+.005*(i%5))*(1-u**4),0,2*Math.PI);c.fill()
  }
  c.restore()
  glow(c,end.x,end.y,1.6,ease((t-.56)/.22))
}
function slash(c:Pen,art:Atlas,t:number,angle:number){
  if(t<0||t>=1)return
  c.save();c.rotate(angle)
  const u=ease(t*5)
  c.beginPath();c.rect(-2.6,-1.3,5.2*u,2.6);c.clip()
  sprite(c,art,'rift',0,0,4.95+.23*t,0,1-t**3)
  glow(c,-2.3+4.6*u,0,.93,1-u)
  c.restore()
}
function twins(c:Pen,art:Atlas,t:number,behind:boolean){
  c.save();c.globalAlpha*=ease(t*7)
  if(behind)sprite(c,art,'trail',0,0,5.11,.1*Math.cos(6*t),.84)
  for(const i of [0,1]){
    const v=orbit(t,i)
    if(behind!==v.behind)continue
    glow(c,v.x,v.y,1.3,.53)
    sprite(c,art,'knife',v.x,v.y,1.77*v.scale,v.angle+.83)
  }
  c.restore()
}
function echoes(c:Pen,art:Atlas,t:number,count:number){
  const size=2.18/Math.max(1,Math.sqrt(count/4))
  glow(c,0,0,3.4,ease(t*6))
  for(let i=0;i<count;i++){
    const v=echoPose(t,i,count)
    c.save();c.translate(v.x,v.y);c.globalAlpha*=v.alpha
    if(v.mirror)c.scale(-1,1)
    sprite(c,art,'smoke',-.36,0,size*1.15,.7+.34*v.lean,.68)
    glow(c,.25,-.08,1.5,.54)
    sprite(c,art,'runner',0,0,size*(.9+v.y*.07),.22+.42*v.lean)
    c.restore()
  }
}
export function drawBlades(c:Pen,kind:Blade,t:number,p:Circle,count:number,art:Atlas,face?:HTMLImageElement,to?:{x:number,y:number}){
  c.save();c.translate(p.x,p.y);c.scale(p.r,p.r)
  c.globalAlpha*=clamp((1-t)*5)
  // Cut out just the source portrait. Nearby units must not occlude the wings of the effect.
  if(kind!=='phase'&&kind!=='shadow'){
    c.save();c.beginPath();c.rect(-6,-6,12,12);c.moveTo(.93,0)
    c.arc(0,0,.93,0,Math.PI*2);c.clip('evenodd')
    if(kind==='dance')twins(c,art,t,true)
    if(kind==='scroll')parchment(c,art,t)
    if(kind==='echo')echoes(c,art,t,count)
    if(kind==='stab')sprite(c,art,'phantom',.71-.37*t,-1.23+.19*t,3.12,-.14*t,1-ease((t-.47)*2))
    c.restore()
  }
  switch(kind){
    case 'dance':twins(c,art,t,false);break
    case 'shadow':if(face&&to)sand(c,art,t,p,to,face);break
    case 'stab':
      sprite(c,art,'arc',-.64-.68*ease(t*4),0,2.64,.29-.7*t,1-t*t)
      c.save();c.rotate(-.55);c.scale(1,.38)
      sprite(c,art,'rift',0,0,4.7,0,.96*(1-t*t));c.restore()
      c.translate(-1.46,1.05);impact(c,t,.8);break
    case 'phase':
      slash(c,art,t*1.09+.06,-.63)
      if(count)slash(c,art,(t-.17)*1.19,.63)
      impact(c,count?(t-.23)*1.34:t,.93);break
    case 'echo':impact(c,(t-.64)*2.8,.92)
  }
  c.restore()
}
