import {halo,ring} from '../summon/effects.ts'
import {fade,pulse,tau,type Pen} from '../summon/stage.ts'
import {mote} from '../animation/death.ts'
import type {Style} from '../animation/reaction.ts'
import {sectors,trajectory,flakes,drift,dust} from './matchGeometry.ts'

let masks:Path2D[]|undefined
function cuts(){
  return masks??=sectors.map(({points})=>{
    const path=new Path2D()
    for(const p of points)path.lineTo(p.x,p.y)
    path.closePath()
    return path
  })
}

// Cropped textures are reused across frames and automatic repeats.
export function cutFrame(base:HTMLCanvasElement){
  return cuts().map((path,i)=>{
    const xs=sectors[i].points.map(p=>p.x),ys=sectors[i].points.map(p=>p.y)
    const x=Math.floor(Math.min(...xs))-1,y=Math.floor(Math.min(...ys))-1
    const w=Math.ceil(Math.max(...xs))-x+1,h=Math.ceil(Math.max(...ys))-y+1
    const image=document.createElement('canvas')
    image.width=w*2
    image.height=h*2
    const c=image.getContext('2d')!
    c.setTransform(2,0,0,2,-2*x,-2*y)
    c.clip(path)
    c.drawImage(base,-224,-224,448,448)
    return {x,y,w,h,image,path}
  })
}
export type Fragments=ReturnType<typeof cutFrame>
function pieces(c:Pen,paths:Fragments,t:number,pull:boolean,power:number){
  for(let i=0;i<paths.length;i++){
    const part=sectors[i],p=trajectory(i,t,pull)
    if(!p.alpha)continue
    c.save()
    c.globalAlpha*=p.alpha
    c.translate(p.x,p.y)
    c.rotate(p.turn)
    c.scale(p.scale,p.scale)
    c.translate(-part.x,-part.y)
    const {image,x,y,w,h,path}=paths[i]
    c.drawImage(image,x,y,w,h)
    c.clip(path)
    c.globalAlpha*=power*(1-t)
    c.strokeStyle=pull?'#b587ff':'#ffdfad'
    c.lineWidth=3
    c.stroke(path)
    c.restore()
  }
}
function ash(c:Pen,base:HTMLCanvasElement,t:number,power:number){
  const k=base.width/448
  for(const f of flakes){
    const p=drift(f,t)
    if(!p.scale)continue
    const w=p.scale*16
    c.drawImage(base,(f.x+224)*k,(f.y+224)*k,16*k,16*k,p.x,p.y,w,w)
    if(p.scale<1){
      c.fillStyle='rgba(255,200,120,'+power*(1-p.scale)+')'
      c.fillRect(p.x,p.y,w,w)
    }
  }
}
function vortex(c:Pen,t:number,power:number){
  const size=fade(t,.02,.55)*(1-fade(t,.58,.98))
  if(size<=0)return
  c.save()
  c.scale(size,size)
  halo(c,0,0,165,'#8c43fb',power)
  c.rotate(t*7)
  for(let i=0;i<8;i++){
    c.rotate(tau/8)
    c.beginPath()
    c.moveTo(18,0)
    c.bezierCurveTo(65,18,105,-72,34,-149)
    c.bezierCurveTo(110,-61,60,45,18,0)
    c.fillStyle='rgba(200,145,255,'+power*.73+')'
    c.fill()
  }
  ring(c,47,'#dbbcff',3)
  c.fillStyle='#09021a'
  c.fill()
  c.restore()
}
export function deathEffect(c:Pen,{base,live,fragments}:{base:HTMLCanvasElement,live:HTMLCanvasElement,fragments:()=>Fragments},
  kind:Style,t:number,power:number,count:number){
  const pull=kind==='B',u=fade(t,.2,1)
  if(t<.2){
    c.save()
    c.globalAlpha=fade(t,.11,.2)
    c.drawImage(base,-224,-224,448,448)
    c.globalAlpha=1-fade(t,.11,.2)
    c.drawImage(live,-224,-224,448,448)
    c.restore()
    if(kind==='A'){
      c.save()
      c.beginPath()
      c.arc(0,-8,155,0,tau)
      c.clip()
      c.globalAlpha=power
      c.strokeStyle='#ffedc0'
      c.lineWidth=2.4
      for(const {points} of sectors){
        const [a,b,d]=points
        const v=fade(t,0,.16)
        c.beginPath()
        c.moveTo(a.x,a.y)
        c.lineTo(a.x+(b.x-a.x)*Math.min(1,v*2),a.y+(b.y-a.y)*Math.min(1,v*2))
        if(v>.5)c.lineTo(b.x+(d.x-b.x)*(2*v-1),b.y+(d.y-b.y)*(2*v-1))
        c.stroke()
      }
      c.restore()
    }
  }else if(kind==='C')ash(c,base,u,power)
  else pieces(c,fragments(),pull?u:.16+.84*u,pull,power)
  if(pull)vortex(c,t,power)
  halo(c,0,-8,156,'#fff2cd',power*pulse(t,.045,.05))
  if(pull)halo(c,0,0,90,'#dbafff',power*pulse(t,.92,.036))
  for(let i=0;i<count;i++){
    const d=dust[i],m=mote(i,u,kind==='A'?'break':'mist')
    const angle=d.angle+u*7,r=(1-u)*(100+d.depth*90)
    const x=pull?Math.cos(angle)*r:m.x*114+(kind==='C'?u*80:0)
    const y=pull?Math.sin(angle)*r:m.y*114
    c.globalAlpha=power*(pull?Math.sin(Math.PI*u):m.alpha)
    c.fillStyle=pull?'#e7c4ff':i%3?'#ffb751':'#fff7e4'
    c.fillRect(x,y,d.size,d.size)
  }
}
