import type {LayerFx} from '../../domain/actionFx.ts'
import {actionProfile} from '../../workshop/appearance.ts'
import type {Circle} from '../aim.ts'
import {smooth} from '../../animation/summon.ts'
import {placementActionTime} from '../../animation/abilityCue.ts'
import {placementPaint} from './placement.ts'
import {stateAction} from './stateAction.ts'
import {guard,guardGlint} from './guard.ts'
import {poisonActionPhase} from '../../animation/poison.ts'
import {poisonFill,poisonLayer} from './poison.ts'
import {geometry} from './geometry.ts'
import {blood} from './blood.ts'
import {bleedActionTime} from '../states/model.ts'
import {rattleLayer} from './rattle.ts'
import {paintMarks,places} from './marks.ts'
import {auraPaint} from './aura.ts'
import {windLayer} from './wind.ts'
import {layerCache} from './cache.ts'

type Pen=CanvasRenderingContext2D
type Profile=Parameters<typeof actionProfile>[0]

// A cosmetic pulse never reads or spends attack counters.
export function traitLevel(elapsed:number,ms:number){
  return smooth(Math.min(elapsed/Math.min(ms,300),(ms+400-elapsed)/400))
}

function markFor(visual:LayerFx['visual']){
  switch(visual){
    case 'poisonMark':return 'poison'
    case 'lifestealMark':return 'lifesteal'
    case 'rebirthMark':return 'rebirth'
    case 'rattle':case 'rattleMark':return 'rattle'
  }
}
export function behindPortrait(visual:LayerFx['visual']){
  return visual==='taunt'||visual==='aura'||visual==='placement'
}
export function isFrontTrait(visual:LayerFx['visual'],variant?:string){
  if(visual==='freeze')return !variant||variant==='shell'
  if(visual==='silence'||visual==='barrier')return true
  return visual==='shield'||!!markFor(visual)||visual==='bleed'||visual==='windfury'||visual==='poison'
}

type Target={legend:boolean,guarded:boolean}
function prepare(ctx:Pen,phone:boolean,style:Profile,fx:LayerFx,{legend,guarded}:Target,hero:boolean,scale:number){
  const unit={...actionProfile(style,fx.visual,legend,phone),...fx}
  if(hero)unit.shape='circle'
  const cache=layerCache()
  if(fx.visual==='silence'||fx.visual==='shield'||fx.visual==='barrier'||fx.visual==='freeze')
    return stateAction(unit,fx,hero,style.silence)
  if(fx.visual==='placement'){
    const placementStyle=(fx.variant??unit.placementStyle) as typeof unit.placementStyle
    const paint=placementPaint(ctx,{...unit,placementStyle})
    return (_c:Pen,time:number)=>paint(placementActionTime(time*1000/(fx.ms+400),unit.placementSpeed))
  }
  if(fx.visual==='aura'){
    const auraStyle=(fx.variant??unit.auraStyle) as typeof unit.auraStyle
    const paint=auraPaint(ctx,{...unit,auraStyle,taunt:guarded?'active':'none'},320)
    return (_c:Pen,time:number,level:number)=>paint(time,0,level)
  }
  if(fx.visual==='bleed'){
    const bleedStyle=(fx.variant??unit.bleedStyle) as typeof unit.bleedStyle
    const drop=blood({...unit,bleedStyle,bleed:false},{start:0,action:'play'},geometry(unit).rx/136)
    return (c:Pen,time:number)=>drop?.(c,time,0,bleedActionTime(time*1000,fx.ms))
  }
  const mark=markFor(fx.visual)
  if(mark){
    const s={...unit,poison:false,rebirth:false,lifesteal:false,rattle:false,armor:0}
    s[mark]=true
    if(fx.variant==='A'||fx.variant==='B'||fx.variant==='C')s[`${mark}Icon`]=fx.variant
    const row=places(s)
    if(fx.visual==='rattle'){
      const pulse=rattleLayer(cache,s,row[0],2)
      return (c:Pen,time:number)=>pulse(c,time*1000/(fx.ms+400))
    }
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
