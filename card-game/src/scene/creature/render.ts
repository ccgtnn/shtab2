import type {ShieldMotion} from '../../animation/unitArmor.ts'
import type {Contact} from '../../animation/shieldImpact.ts'
import {iceMask,refract} from '../states/iceGlass.ts'
import {rattleEnabled} from '../../animation/rattle.ts'
import {rattleLayer} from './rattle.ts'
import type {Frame} from '../../animation/reaction.ts'
import {reactionLight,reactionBadges,recoil} from '../reaction.ts'

import {marks,places,paintMarks,type Marks} from './marks.ts'
import {sphereMotion,type Sphere} from './sphere.ts'
import type {layerCache} from './cache.ts'
import {stateLayer} from '../states/index.ts'
import {blood,type Blood} from './blood.ts'
import {maskedFace,type Mask,type Previews} from './veil.ts'
import type {SurfaceFinish} from './texture.ts'
import {extent,geometry,layout,type Geometry,type Guard,type Numbers} from './geometry.ts'
import {arrowLayer,turnLayer,type Turn} from './turn.ts'
import {portrait} from './portrait.ts'
import {material,energy} from './materials.ts'
import {legendFrame,legendLight,animates,type Legend} from './legend.ts'
import {bindings,shieldState,type Silence} from './silence.ts'
import {guard,guardGlint} from './guard.ts'
import {stats} from './stats.ts'

type Context=CanvasRenderingContext2D
type Appearance={reactionPower:number,reactionShake:number} & Marks & Mask & Blood & Sphere & {divineSize:number,freezeSpeed:number,barrierSpeed:number} & Silence & SurfaceFinish & Guard & Legend & {speed:number} & Geometry & Numbers & Parameters<typeof portrait>[2] & Parameters<typeof material>[1] &
  Turn

export function surface(cache:ReturnType<typeof layerCache>,image:HTMLImageElement,
  s:Appearance & {face:string},density:number,demos:Previews={},now=0,
  tint?:(c:Context,t:number)=>void,
  orbit?:(c:Context,phase:number,slot:number)=>{playing:boolean,left:number}){
  const ratio=geometry(s).rx/136
  const aura=stateLayer({...s,bleed:false},{...demos,bleed:undefined},now,{
    divine:{speed:s.divineSpeed/100,prepare(c,t,level){
      c.scale(s.divineSize/100,s.divineSize/100)
      if(demos.divine?.angle===undefined)sphereMotion(c,s,t,level)
    }},
    freeze:{speed:s.freezeSpeed/100,prepare(c,_t,level){
      if(!glass||!level)return
      c.save();iceMask(c,level);c.globalAlpha*=level*.72;glass(c);c.restore()
    }},barrier:{speed:s.barrierSpeed/100}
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
  const glass=!veil&&(s.freeze||demos.freeze)&&s.freezePower?cache.get(
    ['ice',...shape,s.face,s.zoom,s.panX,s.panY],density,c=>refract(c,face.source,ratio),100):undefined
  const rim=cache.get(['rim',...frame,s.side,s.glow,s.legend&&[s.legendStyle,s.goldWidth,s.goldGlow]],
    density,c=>{
      material(c,s)
      if(s.legend)legendFrame(c,s)
    })
  const row=places(s)
  const signs=row.length?cache.get(['marks',row,...marks.map(k=>s[k]&&[
    s[`${k}Style`],s[`${k}Icon`],s[`${k}Color`],s[`${k}Glow`]])],
    density,c=>paintMarks(c,s,row),Math.max(188,...row.map(p=>Math.ceil(p.y+p.r)+14))):undefined
  const arrows=arrowLayer(s,cache,density)
  const turn=turnLayer(s,cache,density)
  const statLayer=(armor:number)=>cache.get(['stats',...frame,s.style,s.attack,s.enhanced,s.hp,s.baseHP,armor,
    s.icons,s.digits,s.shield,s.x,s.y,s.tx,s.ty,s.hx,s.hy,s.ax,s.ay],density,c=>{
    stats(c,{...s,armor})
  },Math.max(188,extent({...s,taunt:'none',divine:false})+14))
  const front=statLayer(s.armor)
  let withoutArmor:typeof front|undefined
  let positions:ReturnType<typeof layout>|undefined
  const origin=rattleEnabled(s)?row.find(p=>p.key==='rattle'):undefined
  const pulse=origin?rattleLayer(cache,s,origin,density):undefined
  const base=(c:Context)=>{face(c);tint?.(c,1);rim(c)}
  const paint=(c:Context,phase:number,slot=0,hit?:Frame,t=1,overlay?:(c:Context,t:number)=>void,block?:Contact,shield?:ShieldMotion)=>{
    if(hit?.running)recoil(c,hit,136,s.reactionShake)
    back?.(c)
    shine?.(c,phase*s.goldSpeed/100,s.glint/100)
    let playing=false
    if(veil)playing=veil(c,phase,slot)
    else face(c)
    tint?.(c,t)
    rim(c)
    if(s.frame==='D'&&s.motion)energy(c,s,phase*s.speed/100)
    if(animates(s))legendLight(c,s,phase,slot)
    if(aura){
      c.save()
      c.scale(ratio,1)
      playing=aura(c,0,0,136,phase,block)||playing
      c.restore()
    }
    if(turn)playing=turn(c,phase,slot)||playing
    chains?.(c,phase,slot)
    const orbitFrame=orbit?.(c,phase,slot)
    if(orbitFrame?.playing)playing=true
    if(drop)playing=drop(c,phase,slot)||playing
    if(signs){
      c.save()
      if(chains)c.globalAlpha*=.45
      signs(c)
      c.restore()
    }
    if(hit?.running)reactionLight(c,hit,0,0,136,s.reactionPower)
    overlay?.(c,t)
    if(shield){
      withoutArmor??=statLayer(0)
      withoutArmor(c)
      const armor=layout({...s,armor:shield.value||1}).find(b=>b.kind==='armor')
      if(armor&&shield.scale){
        const k=s.reactionShake/100
        c.save()
        c.translate(armor.x+shield.shift*armor.w*k,armor.y)
        c.rotate(shield.angle*k)
        c.scale(shield.scale,shield.scale)
        stats(c,s,[{...armor,x:0,y:0,value:shield.value}])
        c.restore()
      }
      playing=true
    }else front(c)
    if(hit?.running){
      positions??=layout({...s,armor:Math.max(hit.before.armor,hit.after.armor)})
      reactionBadges(c,hit,s,s.reactionPower,undefined,positions)
    }

    if(arrows&&!(s.state==='ready'&&orbitFrame?.left===0))playing=arrows(c,phase,slot)||playing
    return playing
  }
  return Object.assign(paint,{base,pulse})
}
