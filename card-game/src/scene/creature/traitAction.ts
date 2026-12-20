import type {LayerFx} from '../../domain/actionFx.ts'
import {traitProfile} from '../../workshop/appearance.ts'
import type {Circle} from '../aim.ts'
import {smooth} from '../../animation/summon.ts'
import {guard,guardGlint} from './guard.ts'
import {windLayer} from './wind.ts'
import {layerCache} from './cache.ts'

type Pen=CanvasRenderingContext2D
type Profile=Parameters<typeof traitProfile>[0]

// A cosmetic pulse never reads or spends attack counters.
export function traitLevel(elapsed:number,ms:number){
  return smooth(Math.min(elapsed/Math.min(ms,300),(ms+400-elapsed)/400))
}

function prepare(style:Profile,fx:LayerFx,legend:boolean,hero:boolean,scale:number){
  const unit={...traitProfile(style,legend),...fx}
  if(hero)unit.shape='circle'
  const cache=layerCache()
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
  return (c:Pen,fx:LayerFx,b:Circle,elapsed:number,hero:boolean,legend:boolean)=>{
    const level=traitLevel(elapsed,fx.ms)
    if(!level)return
    const scale=b.r*(hero?.89/136:1/173)
    const small=scale<.3
    const key=(hero?4:0)+(legend?2:0)+Number(small)
    if(!layers.has(fx))layers.set(fx,new Map())
    const map=layers.get(fx)!
    if(!map.has(key))map.set(key,prepare(style,fx,legend,hero,scale))
    c.translate(b.x,b.y-(hero?b.r*.05:0))
    c.scale(scale,scale)
    map.get(key)!(c,elapsed/1000,level)
  }
}
