import {marks,places,paintMarks,type Marks} from './marks.ts'
import {sphereMotion,type Sphere} from './sphere.ts'
import type {layerCache} from './cache.ts'
import {stateLayer} from '../states/index.ts'
import {blood,type Blood} from './blood.ts'
import {maskedFace,type Mask,type Previews} from './veil.ts'
import type {SurfaceFinish} from './texture.ts'
import {extent,geometry,type Geometry,type Guard,type Numbers} from './geometry.ts'
import {outline,portrait} from './portrait.ts'
import {material,energy} from './materials.ts'
import {legendFrame,legendLight,animates,type Legend} from './legend.ts'
import {bindings,shieldState,type Silence} from './silence.ts'
import {guard,guardGlint} from './guard.ts'
import {stats} from './stats.ts'

type Context=CanvasRenderingContext2D
type Appearance=Marks & Mask & Blood & Sphere & {divineSize:number,freezeSpeed:number,barrierSpeed:number} & Silence & SurfaceFinish & Guard & Legend & {speed:number} & Geometry & Numbers & Parameters<typeof portrait>[2] & Parameters<typeof material>[1] &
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

export function surface(cache:ReturnType<typeof layerCache>,image:HTMLImageElement,
  s:Appearance & {face:string},density:number,demos:Previews={},now=0){
  const ratio=geometry(s).rx/136
  const aura=stateLayer({...s,bleed:false},{...demos,bleed:undefined},now,{
    divine:{speed:s.divineSpeed/100,prepare(c,t,level){
      c.scale(s.divineSize/100,s.divineSize/100)
      sphereMotion(c,s,t,level)
    }},
    freeze:{speed:s.freezeSpeed/100},barrier:{speed:s.barrierSpeed/100}
  })
  const drop=blood(s,demos.bleed,ratio)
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
    density,c=>portrait(c,image,s),136)
  const veil=maskedFace(s,face,demos.cloak)
  const rim=cache.get(['rim',...frame,s.side,s.glow,s.legend&&[s.legendStyle,s.goldWidth,s.goldGlow]],
    density,c=>{
      material(c,s)
      if(s.legend)legendFrame(c,s)
    })
  const row=places(s)
  const signs=row.length?cache.get(['marks',row,...marks.map(k=>s[k]&&[
    s[`${k}Style`],s[`${k}Icon`],s[`${k}Color`],s[`${k}Glow`]])],
    density,c=>paintMarks(c,s,row),Math.max(188,...row.map(p=>Math.ceil(p.y+p.r)+14))):undefined
  const front=cache.get(['stats',...frame,s.state,s.style,s.attack,s.hp,s.baseHP,s.armor,
    s.icons,s.digits,s.shield,s.x,s.y,s.tx,s.ty,s.hx,s.hy,s.ax,s.ay],density,c=>{
    status(c,s)
    stats(c,s)
  },Math.max(188,extent({...s,taunt:'none',divine:false})+14))
  return (c:Context,phase:number,slot=0,glow?:(phase:number,slot:number)=>boolean)=>{
    back?.(c)
    let playing=false
    if(veil)playing=veil(c,phase,slot)
    else face(c)
    rim(c)
    shine?.(c,phase*s.goldSpeed/100,s.glint/100)
    if(s.frame==='D'&&s.motion)energy(c,s,phase*s.speed/100)
    if(animates(s))legendLight(c,s,phase,slot)
    if(aura){
      c.save()
      c.scale(ratio,1)
      playing=aura(c,0,0,136,phase)||playing
      c.restore()
    }
    if(glow)playing=glow(phase,slot)||playing
    chains?.(c,phase,slot)
    if(drop)playing=drop(c,phase,slot)||playing
    if(signs){
      c.save()
      if(chains)c.globalAlpha*=.45
      signs(c)
      c.restore()
    }
    front(c)
    return playing
  }
}
