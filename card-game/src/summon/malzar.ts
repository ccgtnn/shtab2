import type {RiftFrame} from '../animation/malzar.ts'
import {halo} from './effects.ts'
import {noise,tau,type Pen} from './stage.ts'

type Ink=readonly [string,string,string]
const blood:Ink=['#ff2046','#7d0b37','#ffae85']
const voidInk:Ink=['#ac48ff','#421469','#f3aeff']

// Integrate the tangent along each arm. The curl travels from root to tip.
function tendril(c:Pen,s:RiftFrame,index:number,ink:Ink,phase:number){
  const [rim,body,glint]=ink
  let x=.54,y=-.05
  const side=index===1?-1:1
  const length=[3.85,3.55,3.16][index]*s.reach
  for(let k=0;k<32;k++){
    const u=k/32
    const bend=Math.sin(7*u-5*s.t+phase+index)*.74
    const angle=[-1.01,-.36,.32][index]+bend+side*4.5*u**4
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const d=length/32,w=(.24-.028*index)*(1-u)**1.1*s.reach
    c.save()
    c.translate(x,y);c.rotate(angle)
    c.lineCap='round'
    c.beginPath();c.moveTo(0,0);c.lineTo(d,0)
    c.lineWidth=2*w;c.strokeStyle='#0d021c';c.stroke()
    c.translate(0,-w*.26)
    c.lineWidth=w*1.38;c.strokeStyle=body
    c.beginPath();c.moveTo(0,0);c.lineTo(d,0);c.stroke()
    c.lineWidth=w*.26;c.strokeStyle=rim
    c.beginPath();c.moveTo(0,-.57*w);c.lineTo(d,-.57*w);c.stroke()
    if(k%2===0){
      c.fillStyle=glint
      c.beginPath();c.ellipse(0,w*.74,w*.24,w*.13,0,0,tau);c.fill()
    }
    c.restore()
    x+=dx*d;y+=dy*d
  }
  halo(c,x,y,.22,glint,.8)
}

function fissure(c:Pen,s:RiftFrame,ink:Ink){
  const path=new Path2D()
  for(let i=0;i<=28;i++){
    const u=i/28
    const x=Math.sin(u*Math.PI)*(.65+.64*s.reach+noise(i)*.23)
    path.lineTo(x,(u-.5)*(3+2.4*s.reach))
  }
  c.fillStyle='#070212';c.fill(path)
  c.shadowBlur=12;c.shadowColor=ink[0]
  c.strokeStyle=ink[0];c.lineWidth=.085;c.stroke(path)
  c.strokeStyle=ink[2];c.lineWidth=.022;c.stroke(path)
  c.shadowBlur=0
}

export function abyss(c:Pen,s:RiftFrame,r:number){
  c.save()
  c.scale(r,r);c.translate(0,-s.lift)
  c.globalAlpha*=s.alpha
  halo(c,0,0,6,'#04000d',.96)
  for(const sign of [-1,1]){
    const ink=sign<0?blood:voidInk
    c.save();c.scale(sign,1)
    halo(c,1,0,2.6+s.shock,ink[0],.53+.42*s.shock)
    fissure(c,s,ink)
    if(s.reach>.01)for(let i=0;i<3;i++)tendril(c,s,i,ink,sign*.38)
    c.globalCompositeOperation='lighter'
    for(let i=0;i<31;i++){
      const a=(noise(i)-.5)*Math.PI
      const d=1+3*((noise(i+87)+1-s.t)%1)
      c.save();c.rotate(a)
      c.fillStyle=i%4?ink[0]:ink[2]
      c.fillRect(d,0,.24*noise(i+3),.028)
      c.restore()
    }
    c.restore()
  }
  c.restore()
}
