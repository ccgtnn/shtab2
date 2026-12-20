import {windAngle,windFrame,type LiveWind,type WindMotion} from '../../animation/wind.ts'
import type {Cue} from '../../animation/abilityCue.ts'
import {geometry,type Geometry} from './geometry.ts'
import {pigments,type Pigment} from './markArt.ts'
import type {layerCache} from './cache.ts'

type Pen=CanvasRenderingContext2D
type Wind=Geometry & WindMotion & {
  windStyle:'A'|'B'|'C',windColor:Pigment,windWidth:number,windLength:number,
  windPower:number,windGlow:number,windRadius:number,windWave:number
}

// A tapered wake in polar coordinates. Build it once per material and scale.
function wake(c:Pen,s:Wind,small:boolean){
  const [light,mid,dark]=pigments[s.windColor]
  const width=s.windWidth/100*(small?1.45:1)
  const length=s.windLength*.0205
  const wave=s.windWave/100
  const r=151
  function ribbon(offset:number,thickness:number,span:number,color:string,alpha:number){
    c.beginPath()
    for(let j=0;j<=96;j++){
      const u=Math.min(j,96-j)/48
      const a=-length*span*u
      const bend=s.windStyle==='A'?Math.sin(7*u)*5:s.windStyle==='B'?Math.sin(11*u)*14:23*u-6*Math.sin(6*u)
      const split=offset*(.1+Math.sin(2.5*u))*(s.windStyle==='B'?Math.cos(8*u):1)
      const taper=Math.sqrt(1-u)*Math.min(1,Math.sqrt(u*12))
      const radius=r+wave*bend+width*(split+(j<48?1:-1)*taper*thickness)
      c.lineTo(radius*Math.cos(a),radius*Math.sin(a))
    }
    c.closePath()
    c.fillStyle=color
    c.globalAlpha=alpha
    c.fill()
  }
  const shine=s.windGlow/100
  c.save()
  // The broad translucent edge fades into narrower strands.
  for(let i=6;i>0;i--)ribbon(0,6+i*3,1,mid,.05*shine)
  ribbon(0,8,1,dark,.27)
  ribbon(0,7.2,1,mid,.65)
  ribbon(0,5,.91,light,.88)
  ribbon(0,2.4,.66,'#ffffff',1)
  ribbon(11,1.9,.76,light,.85)
  ribbon(-10,1.35,1.06,light,.86)
  ribbon(16,.9,.48,'#ffffff',.87)
  c.globalAlpha=shine
  const glow=c.createRadialGradient(r,0,0,r,0,30*width)
  glow.addColorStop(0,'#ffffff')
  glow.addColorStop(.28,light+'cd')
  glow.addColorStop(1,mid+'00')
  c.fillStyle=glow
  c.fillRect(r-85,-85,170,170)
  c.globalAlpha=1
  c.fillStyle='#ffffff'
  c.beginPath()
  c.ellipse(r,-3,4*width,9*width,0,0,2*Math.PI)
  c.fill()
  c.restore()
}

export function windLayer(cache:ReturnType<typeof layerCache>,s:Wind,density:number,scale:number,cue?:Cue|LiveWind){
  if(!s.windfury||s.silence!=='off')return
  const small=scale<.3
  const trail=cache.get(['wind',s.windColor,s.windStyle,s.windWidth,s.windLength,s.windWave,s.windGlow,small],
    Math.min(2,density),c=>wake(c,s,small),240)
  const aspect=geometry(s).rx/136
  const direction=s.windDirection==='cw'?1:-1
  const [color]=pigments[s.windColor]
  return (c:Pen,time:number,slot:number,opacity=1)=>{
    const frame=windFrame(s,time,cue)
    if(!frame.left&&!frame.burst){
      // Quiet remnants keep the ability identifiable without signalling readiness.
      c.save()
      c.scale(aspect*s.windRadius/100,direction*s.windRadius/100)
      c.globalAlpha=opacity*.18*s.windPower/100
      c.rotate(-.4)
      trail(c)
      c.rotate(Math.PI)
      trail(c)
      c.restore()
      return frame
    }
    const motion=(time+slot*.213)*s.windSpeed/100
    for(let i=0;i<2;i++){
      const release=i===frame.left?frame.burst:0
      if(i>=frame.left&&!release)continue
      const kick=release?(1-release)*s.windBurst/100:frame.pulse
      const angle=windAngle(s,time+slot*.213,i)
      const wave=s.windWave/100
      const breath=Math.sin(5*motion+i)*wave
      const radius=s.windRadius/100+.022*breath+.07*kick
      c.save()
      c.scale(aspect,1)
      if(s.windStyle==='C'){
        c.rotate(.5*Math.sin(motion*2.2)+.4)
        c.scale(1.06,.87)
      }
      c.rotate(angle+direction*(release?1.65*kick:.22*kick))
      c.scale(radius,radius*direction)
      const alpha=opacity*s.windPower/100*(release||1)
      c.globalAlpha=alpha
      trail(c)
      c.globalCompositeOperation='lighter'
      c.globalAlpha=alpha*Math.min(1,.18+kick*.75)
      c.rotate(-.045-.04*breath)
      const drift=1+.045*breath+.072*kick
      c.scale(drift,drift)
      trail(c)
      c.fillStyle=color
      for(let j=0;j<(small?4:13);j++){
        const u=(j*.618+motion*.82)%1
        const a=-u*s.windLength*.021
        const r=151+Math.sin(j*13+motion*3)*wave*18
        c.globalAlpha=alpha*Math.sin(u*Math.PI)
        c.beginPath()
        c.ellipse(Math.cos(a)*r,Math.sin(a)*r,1.6,3.6,a,0,2*Math.PI)
        c.fill()
      }
      c.restore()
    }
    return frame
  }
}
