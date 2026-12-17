import {geometry,type Geometry} from './geometry.ts'
import {band,type Legend} from './legend.ts'
import {outline} from './portrait.ts'
import type {layerCache} from './cache.ts'

type Context=CanvasRenderingContext2D
export type Turn={
  state:'normal'|'ready'|'chosen'|'target'|'harmful'|'beneficial'|'tired'|'spent'
  sleepPath:'A'|'B'|'C',sleepSwing:number
  sleepShade:number,sleepSize:number,sleepY:number
  readyY:number,turnLight:number,turnWidth:number,turnSpeed:number
}

// CSS ease-out from VoidBreakers, sampled once for all slots.
const easing=Float32Array.from({length:257},(_,i)=>{
  let lo=0,hi=1
  for(let step=0;step<16;step++){
    const u=(lo+hi)/2
    if(u*u*(1.74-.74*u)<i/256)lo=u
    else hi=u
  }
  return hi*hi*(3-2*hi)
})
function ease(p:number){return easing[Math.round(256*p)]}

export function sleepPose(seconds:number,index:number){
  const t=seconds/1.5-index/3
  const p=t-Math.floor(t)
  const rise=ease(p)
  return {alpha:p<.25?ease(4*p):1-ease((p-.25)/.75),rise,size:.7+.4*rise}
}

// Each letter keeps its own trajectory from emission to fade-out.
export function flight(path:Turn['sleepPath'],seconds:number,index:number,rise:number,swing:number){
  const cycle=Math.floor(seconds/1.5-index/3)
  const side=(cycle+index)%2===0?1:-1
  const wave=rise*Math.PI*2
  const strength=swing/100
  if(path==='A'){
    const sway=Math.sin(wave+.35)*Math.sin(Math.PI*rise)
    return {x:42*sway*strength,angle:.31*sway*strength,depth:1}
  }
  if(path==='B'){
    const fan=Math.sin(rise*2.25)*side
    const drift=9*Math.sin(wave+cycle*1.7+index)*rise
    return {x:(fan*(40+index*5)+drift)*strength,angle:fan*.32*strength,depth:1}
  }
  const phase=wave*1.12+index*2*Math.PI/3
  const orbit=Math.sin(phase)*strength
  return {x:orbit*(13+29*rise),angle:orbit*.34,depth:1+.16*strength*Math.cos(phase)}
}

function glyph(c:Context,letter:string){
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='bold 46px system-ui,sans-serif'
  c.lineJoin='round'
  c.strokeStyle='#101129'
  c.lineWidth=5
  c.strokeText(letter,0,0)
  c.fillStyle='#fff8e9'
  c.fillText(letter,0,0)
}

function arrow(c:Context,color:string,density:number){
  const path=new Path2D('M11 -23 L-14 0 11 23 28 23 5 0 28 -23Z')
  c.shadowColor='#090414eb'
  c.shadowBlur=5*density
  c.shadowOffsetY=4*density
  c.strokeStyle='#250b16'
  c.lineWidth=6
  c.lineJoin='round'
  c.stroke(path)
  c.shadowColor='transparent'
  c.fillStyle=color
  c.fill(path)
  c.strokeStyle='#fff0c9'
  c.lineWidth=1.6
  c.stroke(path)
}

export function turnLayer(s:Turn & Geometry & Legend,cache:ReturnType<typeof layerCache>,density:number){
  const state=s.state
  if(state==='normal')return
  const {rx,width}=geometry(s)
  const shape=[s.shape,rx,width]
  if(state==='tired'||state==='spent'){
    const shade=cache.get(['turnShade',...shape],density,c=>{
      c.fillStyle='#0b1026'
      c.fill(outline(s,width/2))
    },136)
    const letters=['Z','z','z'].map(letter=>cache.get(['sleep',letter],density,c=>glyph(c,letter),34))
    return (c:Context,time:number,slot:number)=>{
      c.save()
      c.globalAlpha*=s.sleepShade/100
      shade(c)
      c.restore()
      const seconds=s.turnSpeed?time*s.turnSpeed/100+slot*.19:.36
      for(let i=0;i<3;i++){
        const {rise,alpha,size}=sleepPose(seconds,i)
        const {x,angle,depth}=flight(s.sleepPath,seconds,i,rise,s.sleepSwing)
        const scale=s.sleepSize/100*size*depth
        c.save()
        c.globalAlpha*=alpha
        c.translate(x+12*(1-Math.min(s.sleepSwing/100,1)),-82+s.sleepY-103*rise)
        c.rotate(angle)
        c.scale(scale,scale)
        letters[i](c)
        c.restore()
      }
      return s.turnSpeed>0
    }
  }
  if(state==='ready')return
  const edge=s.legend?band(s).outer:width/2
  const weight=8*s.turnWidth/100
  const color=colors[state]
  const rim=cache.get(['turnRim',...shape,state,edge,weight],density,c=>{
    const path=outline(s,-edge-weight*.6)
    c.strokeStyle='#131026'
    c.lineWidth=weight+4
    c.stroke(path)
    c.shadowColor=color
    c.shadowBlur=12*density
    c.strokeStyle=color
    c.lineWidth=weight
    c.stroke(path)
    c.shadowBlur=0
    c.strokeStyle='#ffffffb0'
    c.lineWidth=weight*.23
    c.stroke(path)
  },196)
  return (c:Context)=>{
    c.save()
    c.globalAlpha*=s.turnLight/100
    rim(c)
    c.restore()
    return false
  }
}

const colors={ready:'#ffdf28',chosen:'#ff3245',target:'#ffbf32',harmful:'#ff3245',beneficial:'#35ff83'}

// Foreground cues always draw after the creature's badges, shields and status icons.
export function arrowLayer(s:Turn & Geometry & Legend,cache:ReturnType<typeof layerCache>,density:number){
  const state=s.state
  if(state==='normal'||state==='tired'||state==='spent')return
  const {rx,ry,width}=geometry(s)
  const edge=s.legend?band(s).outer:width/2
  const color=colors[state]
  const marker=cache.get(['turnArrow',color],density,c=>arrow(c,color,density),46)
  const moving=state!=='chosen'&&s.turnSpeed>0
  return (c:Context,time:number,slot:number)=>{
    const wave=moving?Math.cos(time*s.turnSpeed*.035+slot):0
    c.save()
    c.globalAlpha*=s.turnLight/100
    if(state==='ready'){
      c.translate(0,ry-5+s.readyY+8*wave)
      c.rotate(Math.PI/2)
      c.scale(.99,1.22)
      marker(c)
    }else{
      const offset=rx+edge+3+6*wave
      c.translate(offset,0)
      marker(c)
      c.scale(-1,1)
      c.translate(2*offset,0)
      marker(c)
    }
    c.restore()
    return moving
  }
}
