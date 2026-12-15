import {particleLimit,type ChangeFrame,type Kind} from '../animation/heroChange.ts'
import {fade,light,noise,pulse,tau,type Pen} from '../summon/stage.ts'
import {halo,ring} from '../summon/effects.ts'

type Frame=ChangeFrame<unknown>
type Options={particles:number,changePower:number}
const colors={A:'#ffaf47',B:'#57faff',C:'#ffdf91',D:'#ad72ff'}
const sparks=new Map<Kind,HTMLCanvasElement>()

// Shared light sprites and fracture paths are built once, independent of frame rate.
function spark(kind:Kind){
  let sprite=sparks.get(kind)
  if(!sprite){
    sprite=document.createElement('canvas')
    sprite.width=sprite.height=96
    const c=sprite.getContext('2d')!
    halo(c,48,48,48,colors[kind],1)
    halo(c,48,48,17,'#fffefa',1)
    sparks.set(kind,sprite)
  }
  return sprite
}
const seeds=Array.from({length:particleLimit},(_,i)=>({
  angle:i*2.4,depth:noise(i+3),speed:noise(i+51),size:noise(i+149),
}))

function particles(c:Pen,f:Frame,count:number,power:number){
  const {kind,t,energy}=f
  const sprite=spark(kind)
  for(let i=0;i<Math.min(count,particleLimit);i++){
    const {angle,depth,speed,size}=seeds[i]
    let x,y,alpha=power*energy,stretch=1,rotation=0
    if(kind==='C'){
      const u=(t*(1+speed)+depth)%1
      x=145*Math.cos(angle)*(.35+speed*.65)
      y=142-284*u
      alpha*=Math.sin(u*Math.PI)
      stretch=4
    }else{
      let a=angle,r=0
      if(kind==='A'){
        const spin=fade(t,.06+depth*.16,.8+depth*.15)
        a+=spin*tau*(.8+speed*.7)
        r=98*Math.sqrt(depth)*(1-energy)+energy*(28+speed*82)
        stretch=2.5
        rotation=a
      }else if(kind==='B'){
        const u=fade(t,.29+depth*.19,.91)
        r=12+u*(75+speed*63)
        alpha*=Math.sin(u*Math.PI)
        stretch=3
        rotation=a-Math.PI/2
      }else{
        a-=t*(2+speed*3)
        r=(1-f.visibility)*88+depth*32
      }
      x=Math.cos(a)*r
      y=Math.sin(a)*r
    }
    const d=5+size*11
    light(c,sprite,x,y,d,d*stretch,alpha,rotation)
  }
}

const tiles=Array.from({length:24*24},(_,i)=>({
  x:(i%24)*200/24-100,y:Math.floor(i/24)*200/24-100,delay:noise(i)*.72,
}))

const shards=Array.from({length:12},(_,i)=>{
  const points=[[0,0]]
  for(const side of [i,i+1]){
    const a=side*tau/12
    const edge=[28,54,78,117].map((r,k)=>{
      const angle=a+.22*(noise((side%12)*7+k)-.5)
      return [r*Math.cos(angle),r*Math.sin(angle)]
    })
    points.push(...(side===i?edge:edge.reverse()))
  }
  return {angle:(i+.5)*tau/12,points}
})

function fracture(c:Pen,image:HTMLCanvasElement,t:number,power:number){
  const split=fade(t,.22,.49)
  const heat=fade(t,.025,.24)*(1-split)
  if(split===0)face(c,image)
  for(const {angle,points} of shards){
    c.save()
    const distance=split*96
    c.translate(distance*Math.cos(angle),distance*Math.sin(angle))
    c.rotate(split*Math.sin(angle*7)*.35)
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath()
    if(split>0){
      c.save()
      c.clip()
      c.globalAlpha=1-split
      face(c,image)
      c.restore()
    }
    c.globalAlpha=heat*power
    c.lineWidth=2.3
    c.strokeStyle='#dcffff'
    c.shadowBlur=9
    c.shadowColor=colors.B
    c.stroke()
    c.restore()
  }
}

function face(c:Pen,image:HTMLCanvasElement){
  c.drawImage(image,-100,-100,200,200)
}

function rise(c:Pen,f:Frame,power:number){
  const wave=1-f.visibility
  const y=108-216*fade(f.t,.13,.78)
  const sprite=spark('C')
  light(c,sprite,0,y,185,390,wave*power)
  for(let i=0;i<9;i++){
    const x=(i-4)*18
    light(c,sprite,x,0,15+noise(i)*32,365,power*wave*(.6+.3*Math.sin(i+f.t*12)))
  }
  c.save()
  c.translate(0,12-28*f.t)
  c.globalAlpha=power*wave*.85
  c.fillStyle='#fff9c4'
  c.shadowBlur=24
  c.shadowColor='#ffb127'
  c.beginPath()
  c.moveTo(-68,85)
  c.quadraticCurveTo(-65,45,-22,36)
  c.quadraticCurveTo(-15,27,-22,16)
  c.bezierCurveTo(-48,-60,48,-60,22,16)
  c.quadraticCurveTo(15,27,22,36)
  c.quadraticCurveTo(65,45,68,85)
  c.closePath()
  c.fill()
  c.restore()
}

function eclipse(c:Pen,f:Frame,power:number){
  c.save()
  c.rotate(f.t*tau)
  c.globalAlpha=f.energy*power
  c.strokeStyle='#e1bcff'
  c.lineWidth=1.6
  const r=77+12*Math.cos(f.t*tau)
  for(let i=0;i<16;i++){
    c.rotate(tau/16)
    c.beginPath()
    c.arc(0,0,r,-1.69,-1.45)
    c.moveTo(-5,-r-5)
    c.lineTo(0,-r+6)
    c.lineTo(5,-r-5)
    if(i%2)c.lineTo(-5,-r)
    c.stroke()
  }
  c.restore()
}

// The supplied crop is the only portrait sampled in this frame.
export function paintChange(c:Pen,image:HTMLCanvasElement,x:number,y:number,r:number,f:Frame,s:Options){
  if(!f.energy&&!f.veil)return
  const {kind,t,visibility,energy}=f
  const power=s.changePower/100
  c.save()
  c.translate(x,y)
  c.scale(r/100,r/100)
  c.save()
  c.beginPath()
  c.arc(0,0,100,0,tau)
  c.clip()
  c.fillStyle=kind==='D'?'#080416':'#0c1222'
  if(f.veil)c.globalAlpha=f.veil
  c.fillRect(-101,-101,202,202)
  if(!f.veil){
    if(kind==='B'&&t<.5)fracture(c,image,t,power)
    else if(kind==='A'){
      // Stagger the loss and return of small pieces across the actual portrait.
      face(c,image)
      for(const {x,y,delay} of tiles){
        if(visibility>=delay+.28)continue
        c.globalAlpha=1-fade(visibility,delay,delay+.28)
        c.fillRect(x-.25,y-.25,200/24+.5,200/24+.5)
      }
      c.globalAlpha=1
    }else if(kind==='D'){
      c.save()
      c.beginPath()
      c.arc(0,0,100*visibility,0,tau)
      c.clip()
      face(c,image)
      c.restore()
      c.globalAlpha=power*energy
      ring(c,100*visibility,'#bf84ff',3)
      eclipse(c,f,power)
    }else{
      c.globalAlpha=visibility
      face(c,image)
      c.globalAlpha=1
      if(kind==='C')rise(c,f,power)
    }
  }
  c.restore()
  c.globalCompositeOperation='lighter'
  const hit=power*energy*pulse(t,.5,kind==='B' ? .083 : .13)
  light(c,spark(kind),0,0,250,kind==='B'?110:250,hit)
  if(t>.5&&(kind==='D'||kind==='B')){
    const u=fade(t,.5,.88)
    c.globalAlpha=power*(1-u)
    ring(c,132*Math.sqrt(u),colors[kind],4-3*u)
    c.globalAlpha=1
  }
  if(energy&&power)particles(c,f,s.particles,power)
  c.restore()
}
