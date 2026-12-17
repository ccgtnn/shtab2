import {geometry,type Geometry} from './geometry.ts'
import {outline} from './portrait.ts'
import {gold,metal} from '../statPaint.ts'

export type Legend= {
  legend:boolean,legendStyle:'L1'|'L2'|'L3',legendAnimate:boolean,orbitPower:number,orbit:boolean,
  goldWidth:number,goldGlow:number,glint:number,goldSpeed:number
}
type Frame=Geometry & Legend & {side:'ally'|'enemy'}
type Context=CanvasRenderingContext2D

// Add metal outside the portrait. Keep a narrow strip of the chosen base material.
export function band(s:Geometry & Legend){
  const {width,rx,ry}=geometry(s)
  const inner=width*.14
  const outer=Math.min(21,inner+({L1:10,L2:15,L3:13})[s.legendStyle]*s.goldWidth/100)
  return {inner,outer,mid:(outer+inner)/2,rx,ry}
}

export function legendFrame(c:Context,s:Frame){
  const {inner,outer,mid,ry}=band(s)
  const precious=s.legendStyle==='L2',rift=s.legendStyle==='L3'
  c.save()
  function line(offset:number,width:number,ink:string|CanvasGradient){
    c.lineWidth=width
    c.strokeStyle=ink
    c.stroke(outline(s,-offset))
  }
  c.shadowColor='#ffae25'
  c.shadowBlur=s.goldGlow*.22
  line(mid,outer-inner+3,'#3c1c08')
  c.shadowBlur=0
  line(mid,outer-inner,metal(c,ry,rift?
    ['#ffdb70','#694218','#201017','#97521b','#221529']:
    ['#fff7b6','#e69b34','#79400b','#ffde74','#9e5015','#ffe596']))
  line(outer-1,2.5,metal(c,ry,gold))
  line(inner+1,2,'#ffe691')
  if(precious){
    line(mid,5,'#77370e')
    c.setLineDash([2,5])
    line(mid,4,'#ffdd82')
    c.setLineDash([])
  }
  if(rift){
    line(mid,3.5,'#ac68ff')
    c.setLineDash([24,8,6,8])
    line(mid,(outer-inner)*.82,'#402137')
    line(outer-1,3,'#fff08e')
    c.setLineDash([])
  }
  // Team enamel remains visible against both bright and dark gold.
  line(-geometry(s).width*.22,4,s.side==='ally'?'#63f5ee':'#ff8846')
  c.restore()
}

export function animates(s:Legend){
  return s.legend&&s.goldSpeed>0&&((s.legendAnimate&&s.glint>0)||(s.orbit&&s.orbitPower>0))
}

// Canvas angles increase clockwise. Both heads share a single rotating gradient.
export function rimAngle(slot:number,seconds:number){
  return slot*2.39996323-.78-seconds*(2*Math.PI/1.5)
}

export function legendLight(c:Context,s:Frame,phase:number,slot:number){
  const t=phase*s.goldSpeed/100
  if(s.legendAnimate&&s.glint>0)innerGlint(c,s,t)
  if(s.orbit&&s.orbitPower>0)outerOrbit(c,s,t,slot)
}

function innerGlint(c:Context,s:Frame,t:number){
  const {mid,rx,ry}=band(s)
  c.save()
  c.globalCompositeOperation='lighter'
  c.globalAlpha=s.glint/100
  if(s.legendStyle==='L3'){
    // Sweep a light sector along the actual outline, including rounded corners.
    const angle=t*.74
    const radius=Math.hypot(rx,ry)+30
    c.save()
    c.beginPath()
    c.moveTo(0,0)
    c.arc(0,0,radius,angle-.45,angle)
    c.closePath()
    c.clip()
    c.strokeStyle='#ffda78'
    c.lineWidth=5
    c.shadowColor='#ffac1b'
    c.shadowBlur=12
    c.stroke(outline(s,-mid))
    c.restore()
  }else{
    const progress=t%4
    if(progress<1){
      const pos=(progress*2-1)*(rx+50)
      const g=c.createLinearGradient(pos-36,0,pos+36,0)
      g.addColorStop(0,'#ffffce00')
      g.addColorStop(.5,'#ffffe4')
      g.addColorStop(1,'#ffffce00')
      c.strokeStyle=g
      c.lineWidth=5
      c.stroke(outline(s,-mid))
    }
  }
  c.restore()
}

function outerOrbit(c:Context,s:Frame,t:number,slot:number){
  const {outer}=band(s)
  const angle=rimAngle(slot,t)
  const trail=c.createConicGradient(angle-.08,0,0)
  for(const start of [0,.5]){
    trail.addColorStop(start,'#ffad2900')
    trail.addColorStop(start+.009,'#fff4a8')
    trail.addColorStop(start+.013,'#ffffff')
    trail.addColorStop(start+.025,'#fff4b5')
    trail.addColorStop(start+.065,'#ffba36cf')
    trail.addColorStop(start+.145,'#ff861f55')
    trail.addColorStop(start+.235,'#ff921500')
  }
  const path=outline(s,-outer-6)
  c.save()
  c.globalCompositeOperation='lighter'
  c.strokeStyle=trail
  const power=s.orbitPower/100
  for(const [width,alpha] of [[18,.15],[10,.32],[4.5,1]]){
    c.lineWidth=width
    c.globalAlpha=power*alpha
    c.stroke(path)
  }
  c.restore()
}
