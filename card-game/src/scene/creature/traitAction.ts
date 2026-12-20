import type {LayerFx} from '../../domain/actionFx.ts'
import {traitProfile} from '../../workshop/appearance.ts'
import type {Circle} from '../aim.ts'
import {smooth} from '../../animation/summon.ts'
import {guard,guardGlint} from './guard.ts'
import {poisonActionPhase} from '../../animation/poison.ts'
import {poisonFill,poisonLayer} from './poison.ts'
import {paintMarks,places} from './marks.ts'
import {auraPaint} from './aura.ts'
import {windLayer} from './wind.ts'
import {layerCache} from './cache.ts'

type Pen=CanvasRenderingContext2D
type Profile=Parameters<typeof traitProfile>[0]

// A cosmetic pulse never reads or spends attack counters.
export function traitLevel(elapsed:number,ms:number){
  return smooth(Math.min(elapsed/Math.min(ms,300),(ms+400-elapsed)/400))
}

type Target={legend:boolean,guarded:boolean}
function prepare(ctx:Pen,phone:boolean,style:Profile,fx:LayerFx,{legend,guarded}:Target,hero:boolean,scale:number){
  const tier=style.byRarity[legend?'legend':'normal']
  const options=fx.visual==='aura'?style.aura(legend,phone):
    fx.visual==='lifestealMark'?tier.lifesteal:fx.visual==='rebirthMark'?tier.rebirth:
    fx.visual==='poison'||fx.visual==='poisonMark'?{poisonIcon:style.poisonIcon,...tier.poison}:undefined
  const unit={...traitProfile(style,legend),...options,...fx}
  if(hero)unit.shape='circle'
  const cache=layerCache()
  if(fx.visual==='aura'){
    const auraStyle=(fx.variant??unit.auraStyle) as typeof unit.auraStyle
    const paint=auraPaint(ctx,{...unit,auraStyle,taunt:guarded?'active':'none'},320)
    return (_c:Pen,time:number,level:number)=>paint(time,0,level)
  }
  if(fx.visual==='poisonMark'||fx.visual==='lifestealMark'||fx.visual==='rebirthMark'){
    const mark=fx.visual==='poisonMark'?'poison':fx.visual==='lifestealMark'?'lifesteal':'rebirth'
    const s={...unit,poison:false,rebirth:false,lifesteal:false,rattle:false,armor:0}
    s[mark]=true
    if(fx.variant==='A'||fx.variant==='B'||fx.variant==='C')s[`${mark}Icon`]=fx.variant
    const row=places(s)
    const emblem=cache.get([mark],1.5,c=>paintMarks(c,s,row),210)
    return (c:Pen,_time:number,level:number)=>{
      c.globalAlpha=level
      emblem(c)
    }
  }
  if(fx.visual==='poison'){
    const poisonEffect=(fx.variant??unit.poisonEffect) as typeof unit.poisonEffect
    const venom=poisonLayer(cache,{...unit,poisonEffect},.85)
    const fill=poisonEffect==='A'?poisonFill(unit,unit):undefined
    return (c:Pen,time:number,level:number)=>{
      const phase=poisonActionPhase(time*1000,fx.ms,unit.poisonSpeed)
      c.globalAlpha=level
      fill?.(c,phase)
      venom(c,phase)
    }
  }
  if(fx.visual==='taunt'){
    const tauntStyle=(fx.variant??unit.tauntStyle) as typeof unit.tauntStyle
    const s={...unit,tauntStyle,taunt:'active'} as const
    const plate=cache.get(['guard'],.85,c=>guard(c,s),Math.ceil(220*Math.max(s.guardWidth,s.guardHeight)/100)+5)
    const shine=guardGlint(s)
    return (c:Pen,time:number,level:number)=>{
      c.globalAlpha=level
      plate(c)
      shine(c,time,level*s.glint/100)
    }
  }
  const windStyle=(fx.variant??unit.windStyle) as typeof unit.windStyle
  const orbit=windLayer(cache,{...unit,windStyle,windfury:true,silence:'off'},.85,scale,{left:2,start:0})!
  return (c:Pen,time:number,level:number)=>orbit(c,time,0,level)
}

// A layer owns its cached materials only while the action is reachable.
export function traitPainter(style:Profile){
  const layers=new WeakMap<LayerFx,Map<number,ReturnType<typeof prepare>>>()
  return (c:Pen,fx:LayerFx,b:Circle,elapsed:number,hero:boolean,target:Target)=>{
    const level=traitLevel(elapsed,fx.ms)
    if(!level)return
    const scale=b.r*(hero?.89/136:1/173)
    const small=scale<.3
    const phone=fx.visual==='aura'&&innerWidth<innerHeight
    const key=(target.guarded?16:0)+(phone?8:0)+(hero?4:0)+(target.legend?2:0)+Number(small)
    if(!layers.has(fx))layers.set(fx,new Map())
    const map=layers.get(fx)!
    if(!map.has(key))map.set(key,prepare(c,phone,style,fx,target,hero,scale))
    c.translate(b.x,b.y-(hero?b.r*.05:0))
    c.scale(scale,scale)
    map.get(key)!(c,elapsed/1000,level)
  }
}
