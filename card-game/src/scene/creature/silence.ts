import {type Geometry,type Guard} from './geometry.ts'
import {outline} from './portrait.ts'

export type Silence={silence:'off'|'A'|'B'|'C',chainSize:number,chainSpeed:number,chainLight:number,chainY:number}
type Pen=CanvasRenderingContext2D

export function shieldState(s:Silence & Guard){
  return s.silence!=='off'&&s.taunt==='active'?'suppressed':s.taunt
}

// Bake the metal and alternating edge-on links once per cached appearance.
export function strip(density:number){
  const tile=document.createElement('canvas')
  tile.width=Math.ceil(800*density)
  tile.height=Math.ceil(64*density)
  const c=tile.getContext('2d')!
  c.scale(density,density)
  c.translate(400,32)
  const metal=c.createLinearGradient(0,-12,0,12)
  ;['#fbe9ff','#c682ff','#5722b2','#a962ff','#f2baff'].forEach((v,i)=>metal.addColorStop(i/4,v))
  for(const edge of [false,true]){
    const path=new Path2D()
    for(let i=-16;i<=16;i++){
      if(Boolean(i%2)!==edge)continue
      if(edge){path.moveTo(i*25-14,0);path.lineTo(i*25+14,0)}
      else path.roundRect(i*25-18,-9,36,18,9)
    }
    c.lineCap='round'
    c.strokeStyle='#1b0438'
    c.lineWidth=edge?10:11
    c.shadowColor='#a629ff'
    c.shadowBlur=9*density
    c.stroke(path)
    c.shadowBlur=0
    c.strokeStyle=edge?'#aa63fa':metal
    c.lineWidth=edge?6:7
    c.stroke(path)
    if(edge){
      c.save()
      c.translate(0,-2)
      c.strokeStyle='#f7caff'
      c.lineWidth=1.7
      c.stroke(path)
      c.restore()
    }
  }
  return tile
}

function seal(c:Pen){
  const gem=new Path2D('M0 -31 L25 -13 22 15 0 33 -22 15 -25 -13Z')
  const g=c.createLinearGradient(0,-30,0,31)
  g.addColorStop(0,'#da90ff')
  g.addColorStop(.32,'#6b23cc')
  g.addColorStop(1,'#210738')
  c.fillStyle=g
  c.fill(gem)
  c.strokeStyle='#240c44'
  c.lineWidth=9
  c.stroke(gem)
  c.strokeStyle='#dda6ff'
  c.lineWidth=3.5
  c.stroke(gem)
  c.strokeStyle='#fff1ff'
  c.lineWidth=4
  c.stroke(new Path2D('M-11 -6 L0 -15 11 -6 0 14Z M-10 14 L10 -15'))
}

export function bindings(s:Geometry & Silence,links:HTMLCanvasElement){
  const clip=outline(s,4)
  const size=s.chainSize/100
  const cross=s.silence==='A',lock=s.silence==='B'
  const glow=s.chainLight/100
  return (c:Pen,phase:number,slot:number)=>{
    const time=phase*s.chainSpeed/100+slot*1.37
    c.save()
    c.clip(clip)
    c.translate(0,s.chainY+(cross?22:lock?54:24))
    function strand(angle:number,sign:number,half=false){
      c.save()
      c.rotate(angle+sign*.018*Math.sin(time*2))
      c.scale(size,size)
      if(half){
        c.beginPath()
        c.rect(-4,-64,420,128)
        c.clip()
      }
      const slide=sign*5*Math.sin(time*2)
      c.drawImage(links,slide-400,-32,800,64)
      if(glow){
        const u=(time*.42+(sign===1?0:.48))%1
        const x=(half?u*245-22:u*430-215)/size
        const light=c.createRadialGradient(x,0,0,x,0,41)
        light.addColorStop(0,'#fffaff')
        light.addColorStop(.18,'#efaeff')
        light.addColorStop(.53,'#932aff88')
        light.addColorStop(1,'#8000ff00')
        c.globalCompositeOperation='lighter'
        c.globalAlpha*=glow
        c.fillStyle=light
        c.fillRect(x-42,-42,84,84)
      }
      c.restore()
    }
    if(lock){
      strand(-.48,1,true)
      strand(Math.PI+.48,-1,true)
      c.scale(size,size)
      seal(c)
    }else{
      if(cross)strand(.65,-1)
      strand(cross?-.65:-.38,1)
    }
    c.restore()
  }
}
