import {trailPoint,type Flight} from '../animation/rattleFlight.ts'
import {glint,haze,type Pen} from './spellLight.ts'

const tau=2*Math.PI
const colors={
  hurt:['#c11c6a','#ff6339','#fff2b5'],heal:['#077f70','#40ffac','#eaffcf'],
  armor:['#1b52de','#5eeeff','#f0ffff'],shield:['#dc6914','#ffcb32','#fffee3'],
  control:['#7c22ce','#d283ff','#ffebff'],hand:['#3f28d6','#9185ff','#ffffed'],
  summon:['#01816d','#7cffcb','#fffcca'],mana:['#2243e9','#1ec9ff','#caffff']
} as const
export type Tone=keyof typeof colors

function trail(c:Pen,f:Flight,tone:Tone,r:number){
  const [dark,light,hot]=colors[tone]
  const tail=f.late?0:Math.max(0,f.head-.72+f.after*2)
  c.save();c.globalAlpha*=f.beam;c.lineCap='round'
  for(const strand of [0,-1,1]){
    c.beginPath()
    for(let i=0;i<=24;i++){
      const k=tail+(f.head-tail)*i/24
      const curl=Math.sin(k*12-f.u*7)*strand*r*.18
      const {x,y}=trailPoint(f,k,curl)
      c.lineTo(x,y)
    }
    if(!strand){
      c.globalAlpha*=.32;c.strokeStyle=dark;c.lineWidth=r*.22;c.stroke()
      c.globalAlpha=f.beam
    }
    c.strokeStyle=strand?light:hot;c.lineWidth=Math.max(1,r*(strand?.026:.05));c.stroke()
  }
  const head=trailPoint(f,f.head)
  haze(c,head.x,head.y,r*.79,dark,1)
  haze(c,head.x,head.y,r*.43,light,1)
  glint(c,head.x,head.y,r*.31,hot)
  c.restore()
}

export function paintRattle(c:Pen,f:Flight,tone:Tone,local:boolean){
  const [dark,light,hot]=colors[tone]
  const {from,to,charge,burst,u,after}=f
  const r=Math.min(from.r,65)
  c.save()
  c.globalCompositeOperation='lighter'
  if(charge>0){
    c.save();c.translate(from.x,from.y);c.globalAlpha*=charge
    haze(c,0,0,r*1.32,dark,.85)
    for(let i=0;i<13;i++){
      const k=(i*.618+u*.86)%1,a=i*2.4+k*1.6
      const d=r*(1.16-k)
      c.beginPath();c.arc(0,0,d,a,a+.44*k)
      c.strokeStyle=i%3?light:hot;c.lineWidth=Math.max(1,r*.047*k);c.stroke()
    }
    haze(c,0,0,r*.57,light,1)
    glint(c,0,0,r*.43,hot);c.restore()
  }
  if(!local&&f.beam>0&&f.length>0)trail(c,f,tone,r)
  if(burst>0){
    c.save();c.translate(to.x,to.y);c.globalAlpha*=burst
    const radius=to.r*(local?.32+after*1.32:.85+after*.36)
    for(let i=0;i<3;i++){
      const a=after*2+i*tau/3
      c.beginPath();c.arc(0,0,radius,a,a+1.78)
      c.lineWidth=Math.max(1,r*.058*burst);c.strokeStyle=light;c.stroke()
    }
    for(let i=0;i<16;i++){
      const a=i*2.4,d=radius+r*Math.sqrt(after)*(.24+(i*7%11)/13)
      const x=Math.cos(a)*d,y=Math.sin(a)*d
      haze(c,x,y,r*.24,light,.58)
      glint(c,x,y,r*(i%4?.06:.15)*burst,hot)
    }
    c.restore()
  }
  c.restore()
}
