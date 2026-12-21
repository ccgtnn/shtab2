import type {Seal} from '../animation/spellCue.ts'
import {sigils} from '../shared/sigils.ts'
import {glint,haze,hues,sparks,type Pen} from './spellLight.ts'
import {crown} from './spellCrown.ts'

const paths=new Map<string,Path2D>()
const tau=Math.PI*2

// The portrait masks the roots of the wings. Keep their tips facing the field.
export function spellBehind(c:Pen,s:Seal,x:number,y:number,r:number,top:boolean){
  c.save()
  c.translate(x,y)
  c.scale(r/100,(top?-r:r)/100)
  c.globalAlpha*=s.alpha
  crown(c,s)
  if(top)lightRim(c,s)
  c.restore()
}

function crest(c:Pen,s:Seal,top:boolean){
  const [dark,light,hot]=hues[s.home]
  let path=paths.get(s.home)
  if(!path){path=new Path2D(sigils[s.home]);paths.set(s.home,path)}
  c.save()
  c.translate(0,-s.rise)
  if(top)c.scale(1,-1)
  const size=s.size*(1+.12*s.flash)
  c.scale(size,size)
  haze(c,0,0,82,dark,1)
  c.globalCompositeOperation='lighter'
  haze(c,0,0,62,light,.6)
  const a=s.angle*.45
  for(let i=0;i<4;i++){
    const start=a+i*tau/4
    c.beginPath();c.arc(0,0,49,start+.17,start+1.38)
    c.lineWidth=1.4;c.strokeStyle=hot;c.stroke()
    glint(c,49*Math.cos(start),49*Math.sin(start),i%2?5:10,hot)
  }
  c.globalCompositeOperation='source-over'
  c.scale(2.55,2.55);c.translate(-16,-16)
  c.lineJoin='round'
  c.strokeStyle='#0a061ed9';c.lineWidth=1.8;c.stroke(path)
  c.strokeStyle=hot;c.lineWidth=.72;c.stroke(path)
  const shift=(s.u-.45)*26
  const enamel=c.createLinearGradient(8,shift,21,32+shift)
  enamel.addColorStop(0,light);enamel.addColorStop(.31,hot)
  enamel.addColorStop(.47,'#ffffff');enamel.addColorStop(.5,light)
  enamel.addColorStop(.85,hot);enamel.addColorStop(1,dark)
  c.fillStyle=enamel;c.fill(path,'evenodd')
  c.restore()
}

function lightRim(c:Pen,s:Seal){
  const [,light,hot]=hues[s.home]
  c.save()
  c.globalCompositeOperation='lighter'
  for(let i=-5;i<=5;i++){
    const a=i*.255
    haze(c,Math.sin(a)*93,-Math.cos(a)*93,46,light,(.58+.17*s.flash)*Math.cos(a))
  }
  for(let i=0;i<8;i++){
    const t=(s.u+i*.125)%1
    const start=Math.PI+.34+t*2.08
    c.save();c.globalAlpha*=Math.sin(t*Math.PI)
    c.beginPath();c.arc(0,0,88+(i%4)*6,start,start+.38)
    c.strokeStyle=i%2?light:hot;c.lineWidth=1+i%3;c.stroke()
    c.restore()
  }
  sparks(c,s)
  c.save()
  c.translate(0,-99);c.scale(1,.12)
  haze(c,0,0,167,light,.35+.65*s.flash)
  haze(c,0,0,95,hot,.35+.65*s.flash)
  c.restore()
  c.restore()
}

// The upper hero has stat badges along the field-facing half of the rim.
export function paintSigil(c:Pen,s:Seal,x:number,y:number,r:number,top=false){
  c.save()
  c.translate(x,y)
  c.scale(r/100,(top?-r:r)/100)
  c.globalAlpha*=s.alpha
  if(!top)lightRim(c,s)
  c.globalCompositeOperation='source-over'
  crest(c,s,top)
  c.restore()
}
