import {fireAudio} from '../audio.ts'
import {combat} from './combat.ts'
import {targeting} from './targeting.ts'
import type {Match} from './match.ts'
import {drawCarry,drawGap} from '../summon/scene.ts'
import {materialize} from '../summon/materialize.ts'
import {progress} from '../animation/summon.ts'
import {arenaHand} from './hand.ts'
import {frameClock} from '../heroes/timeline.ts'
import {table} from './table.ts'
import {furniture,rivalHand,emblem} from './hud.ts'
import type {Art} from './assets.ts'
import type {Board,Options,Device} from './layout.ts'

export function view(canvas:HTMLCanvasElement,art:Art,match:Match,update:()=>void){
  const c=canvas.getContext('2d')!
  const clock=frameClock()
  const layer=document.createElement('canvas'),base=document.createElement('canvas')
  const p=layer.getContext('2d')!,background=base.getContext('2d')!
  let wake=()=>{}
  const aim=targeting(canvas,match,()=>wake())
  const hand=arenaHand(canvas,art,()=>wake(),match,update,aim)
  match.fire.onCue=(shot,event)=>fireAudio.cue(shot,event,1)
  let last=''
  let previous:Device|undefined
  let actors:ReturnType<Art['portraits']>
  function redraw(b:Board,s:Options){
    const profile=b.phone?'phone':'desktop'
    if(previous!==profile){actors=art.portraits(profile);previous=profile}
    const dpr=Math.min(2,devicePixelRatio)
    const key=[b.w,b.h,dpr,b.mid].join('/')
    if(key!==last){
      for(const surface of [canvas,layer,base]){
        const w=Math.round(b.w*dpr),h=Math.round(b.h*dpr)
        if(surface.width!==w)surface.width=w
        if(surface.height!==h)surface.height=h
      }
      background.setTransform(dpr,0,0,dpr,0,0)
      table(background,b)
      last=key
    }
    p.setTransform(dpr,0,0,dpr,0,0)
    p.drawImage(base,0,0,b.w,b.h)
    emblem(p,b);rivalHand(p,b,s.back)
    for(const side of b.sides){
      furniture(p,b,side,art,match.hand.mana)
    }
    hand.layout(b)
    aim.layout(b)
    const fight=combat(b,match,actors,aim,art)
    const {field,play}=match
    let lastTime=clock.seconds()
    let running=false
    function paint(t:number){
      c.drawImage(layer,0,0)
      c.save();c.scale(dpr,dpr)
      const dt=(t-lastTime)*1000
      lastTime=t
      field.advance(dt)
      play.advance(dt)
      let motion=hand.paint(dt)||field.moving||play.active
      motion=fight(c,t,dt,update)||motion
      const a=play.arrival
      if(a){
        c.save()
        c.translate(a.unit.pose.x,a.unit.pose.y)
        materialize({c,a,t:progress(a),art:art.faces.get(a.unit.card)!,strength:1})
        c.restore()
      }
      drawCarry(c,play,art)
      drawGap(c,play,art,play.clock)
      c.restore()
      running=motion
      return motion
    }
    wake=()=>{if(!running){running=true;clock([paint],100)}}
    paint(clock.seconds())
    clock([paint],100)
  }
  return redraw
}
