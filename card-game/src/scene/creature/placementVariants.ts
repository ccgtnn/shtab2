import {noise,tau} from '../../summon/stage.ts'
import type {placementPose} from '../../animation/abilityCue.ts'

type Pen=CanvasRenderingContext2D
type Pose=ReturnType<typeof placementPose>
type Palette=readonly [string,string,string]

// Three precomputed branching paths alternate as the discharge travels outward.
function storm(c:Pen,[light,mid]:Palette){
  const bolts=Array.from({length:3},(_,k)=>{
    const path=new Path2D()
    for(let i=0;i<9;i++){
      const a=tau*i/9+k*.053
      const point=(r:number,b:number)=>[Math.cos(b)*r,Math.sin(b)*r] as const
      const seed=i*47+k*71
      path.moveTo(...point(76,a))
      for(let j=1;j<=7;j++){
        const r=78+j*21
        const b=a+(noise(seed+j)-.5)*.22
        path.lineTo(...point(r,b))
        if(j===3||j===5){
          const side=j===3?-1:1
          path.lineTo(...point(r+9,b+.10*side))
          path.lineTo(...point(r+24,b+.17*side))
          path.moveTo(...point(r,b))
        }
      }
    }
    return path
  })
  return (t:number,power:number,{open,fade}:Pose)=>{
    c.save()
    c.lineCap='round'
    c.lineJoin='round'
    const scale=.68+.32*open-.08*fade
    c.scale(scale,scale)
    c.rotate(t*.22)
    const path=bolts[Math.floor(t*11)%bolts.length]
    const stroke=(color:string,width:number,alpha:number)=>{
      c.globalAlpha=power*alpha
      c.lineWidth=width
      c.strokeStyle=color
      c.stroke(path)
    }
    stroke(mid,18,.24)
    stroke(light,8,.54)
    stroke('#fffefa',2.7,1)
    c.restore()
  }
}

function comets(c:Pen,[light,mid]:Palette){
  const star=new Path2D('M0 -24 Q3 -3 18 0 Q3 3 0 24 Q-3 3 -18 0 Q-3 -3 0 -24Z')
  const glow=c.createRadialGradient(0,0,1,0,0,32)
  glow.addColorStop(0,'#ffffff')
  glow.addColorStop(.24,light)
  glow.addColorStop(.55,mid+'ab')
  glow.addColorStop(1,mid+'00')
  return (t:number,power:number,{open,fade}:Pose)=>{
    c.save()
    c.rotate(6*t+open)
    c.lineCap='round'
    const r=120+78*open-35*fade
    for(let i=0;i<3;i++){
      c.rotate(tau/3)
      for(let j=0;j<18;j++){
        const k=1-j/18,a=-.096*j
        c.beginPath()
        c.arc(0,0,r,a-.107,a)
        c.strokeStyle=j<5?light:mid
        c.globalAlpha=k*power
        c.lineWidth=16*k
        c.stroke()
      }
      c.save()
      c.globalAlpha=power
      c.translate(r,0)
      c.rotate(t*4)
      c.fillStyle=glow
      c.fillRect(-32,-32,64,64)
      c.fillStyle='#fff'
      c.fill(star)
      c.restore()
    }
    c.restore()
  }
}

function crystals(c:Pen,[light,mid,dark]:Palette){
  const cut=new Path2D('M0 -55 L22 -17 L14 33 L0 48 L-17 21 L-22 -16 Z')
  const facet=new Path2D('M0 -55 L-22 -16 L-3 -5 L22 -17 Z M-3 -5 L14 33 L0 48 Z')
  const glint=new Path2D('M0 -55 L-3 -5 L-22 -16 Z')
  const fill=c.createLinearGradient(-18,21,13,-36)
  fill.addColorStop(0,dark)
  fill.addColorStop(.62,mid)
  fill.addColorStop(1,light)
  return (t:number,power:number,{open,fade}:Pose)=>{
    c.save()
    c.rotate(t*.29)
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      c.save()
      const k=i%3===0?1:.58+.22*noise(i)
      c.translate(0,-110-67*open-28*fade)
      c.rotate((noise(i+1)-.5)*(.46+fade))
      c.scale(k*(1-.55*fade),k*(1-.55*fade))
      c.fillStyle=fill
      c.fill(cut)
      c.lineWidth=2.8
      c.stroke(cut)
      c.fillStyle=light
      c.globalAlpha=power*(.4+.3*Math.sin(t*13+i))
      c.fill(facet)
      c.globalAlpha=power
      c.fillStyle='white'
      c.fill(glint)
      c.restore()
    }
    c.restore()
  }
}

export const variants={D:storm,E:comets,F:crystals}
