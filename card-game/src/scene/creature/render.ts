import type {SurfaceFinish} from './texture.ts'
import {extent,geometry,type Geometry,type Guard,type Numbers} from './geometry.ts'
import {outline,portrait} from './portrait.ts'
import {material,energy} from './materials.ts'
import {legendFrame,legendLight,animates,type Legend} from './legend.ts'
import {bindings,strip,shieldState,type Silence} from './silence.ts'
import {guard,guardGlint} from './guard.ts'
import {stats} from './stats.ts'

type Context=CanvasRenderingContext2D
type Appearance=Silence & SurfaceFinish & Guard & Legend & {speed:number} & Geometry & Numbers & Parameters<typeof portrait>[2] & Parameters<typeof material>[1] &
  {state:'normal'|'ready'|'chosen'|'target'|'tired'}

function status(c:Context,s:Appearance){
  if(s.state==='normal')return
  c.save()
  if(s.state==='tired'){
    c.fillStyle='#11182f88'
    c.fill(outline(s,geometry(s).width/2))
    c.fillStyle='#e4efff'
    c.font='bold 35px Georgia'
    c.fillText('Z',-10,-70)
    c.font='bold 22px Georgia'
    c.fillText('z',15,-94)
  }else{
    c.strokeStyle={chosen:'#ffcf45',ready:'#7cff88',target:'#ff565e'}[s.state]
    c.shadowColor=c.strokeStyle
    c.shadowBlur=15
    c.lineWidth=6
    if(s.state==='target')c.setLineDash([14,9])
    c.stroke(outline(s,s.legend?-24:-geometry(s).width/2-6))
    if(s.state==='chosen'){
      c.fillStyle=c.strokeStyle
      if(s.legend)c.rotate(-.56)
      c.fill(new Path2D('M-15 -174 L0 -160 15 -174Z'))
    }
  }
  c.restore()
}

function layer(radius:number,density:number,draw:(c:Context)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.ceil(2*radius*density)
  const c=canvas.getContext('2d')!
  c.scale(canvas.width/(2*radius),canvas.width/(2*radius))
  c.translate(radius,radius)
  draw(c)
  return (target:Context)=>target.drawImage(canvas,-radius,-radius,2*radius,2*radius)
}

// Keep only layers referenced by the current view. Animation parameters stay live.
export function layerCache(){
  const layers=new Map<string,ReturnType<typeof layer>>()
  const used=new Set<string>()
  const strips=new Map<number,HTMLCanvasElement>()
  const densities=new Set<number>()
  function get(key:unknown[],density:number,draw:(c:Context)=>void,radius=188){
    const id=JSON.stringify([density,radius,...key])
    used.add(id)
    if(!layers.has(id))layers.set(id,layer(radius,density,draw))
    return layers.get(id)!
  }
  function links(density:number){
    densities.add(density)
    if(!strips.has(density))strips.set(density,strip(density))
    return strips.get(density)!
  }
  function prune(){
    for(const key of layers.keys())if(!used.has(key))layers.delete(key)
    for(const key of strips.keys())if(!densities.has(key))strips.delete(key)
    used.clear()
    densities.clear()
  }
  return {get,links,prune}
}

export function surface(cache:ReturnType<typeof layerCache>,image:HTMLImageElement,
  s:Appearance & {face:string},density:number){
  const taunt=shieldState(s)
  const chains=s.silence==='off'?undefined:bindings(s,cache.links(density))
  const shine=taunt==='active'&&s.legend&&s.legendAnimate&&s.glint&&s.goldSpeed?guardGlint(s):undefined
  const shape=[s.shape,s.shape==='circle'?1:s.ratio]
  const frame=[...shape,s.frame,s.thickness,s.legend]
  const back=taunt==='none'?undefined:cache.get(
    ['shield',...shape,taunt,s.tauntStyle,s.guardWidth,s.guardHeight,
      taunt==='active'?[s.legend,s.finish,s.relief]:s.ghost],
    density,c=>guard(c,{...s,taunt}),Math.ceil(220*Math.max(s.guardWidth,s.guardHeight)/100)+5)
  const face=cache.get(['face',...shape,s.face,s.zoom,s.panX,s.panY],
    density,c=>portrait(c,image,s),150)
  const rim=cache.get(['rim',...frame,s.side,s.glow,s.legend&&[s.legendStyle,s.goldWidth,s.goldGlow]],
    density,c=>{
      material(c,s)
      if(s.legend)legendFrame(c,s)
    })
  const front=cache.get(['stats',...frame,s.state,s.style,s.attack,s.hp,s.baseHP,s.armor,
    s.icons,s.digits,s.shield,s.x,s.y,s.tx,s.ty,s.hx,s.hy,s.ax,s.ay],density,c=>{
    status(c,s)
    stats(c,s)
  },Math.max(188,extent({...s,taunt:'none'})+14))
  return (c:Context,phase:number,slot=0)=>{
    back?.(c)
    face(c)
    rim(c)
    shine?.(c,phase*s.goldSpeed/100,s.glint/100)
    if(s.frame==='D'&&s.motion)energy(c,s,phase*s.speed/100)
    if(animates(s))legendLight(c,s,phase,slot)
    chains?.(c,phase,slot)
    front(c)
  }
}
