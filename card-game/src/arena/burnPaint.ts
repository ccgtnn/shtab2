import {heat} from '../creatures/burn/heat.ts'
import {beforeContact,veilContact,veilEnd,veilPower} from '../animation/burnVeil.ts'
import {mark} from '../creatures/burn/marks.ts'
import type {Circle} from '../scene/aim.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {BurnHit} from './burning.ts'

type Pen=CanvasRenderingContext2D
type Hit=BurnHit&{hp:number,anchor?:Circle,painted?:boolean}

// Share one workshop frame per phase, even when a spell ignites both rows.
function sheet(art:Art){
  const paint=heat()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=320
  const c=canvas.getContext('2d')!
  c.setTransform(100,0,0,100,160,160)
  let frame=-1
  return (target:Pen,t:number,power:number)=>{
    const index=Math.floor(t*30)
    if(frame!==index){
      frame=index
      c.clearRect(-1.6,-1.6,3.2,3.2)
      paint(c,2,t,power,art.flames().trail)
    }
    target.drawImage(canvas,-1.6,-1.6,3.2,3.2)
  }
}

export function burnPaint(g:Match,art:Art){
  const live=new Map<number,Hit>()
  let rest:ReturnType<typeof sheet>|undefined,impact:typeof rest
  let age=0,clock=0,visible=false
  g.onBurn=hits=>{
    live.clear()
    // Keep lethal contact visible even when the row immediately closes.
    age=hits.some(hit=>!g.arena.shown[hit.id]) ? veilContact:0
    impact=undefined
    for(const hit of hits)live.set(hit.id,{...hit,hp:g.arena.shown[hit.id],anchor:g.field.points[hit.id]&&{...g.field.points[hit.id]}})
  }
  function paint(c:Pen,id:number,r:number,screenRadius:number){
    const hit=live.get(id)
    const state=g.states.get(id),count=state.burn??0
    if(!hit&&!count)return
    visible=true
    c.save()
    c.scale(r,r)
    if(hit){
      hit.painted=true
      impact??=sheet(art)
      impact(c,clock,veilPower(age))
    }else (rest??=sheet(art))(c,clock,0)
    const stacks=hit&&age<veilContact?hit.burn:count
    if(stacks){
      if(state.poison||state.rebirth||state.rattle||state.lifesteal)c.translate(0,-.19)
      mark(c,2,stacks,screenRadius)
    }
    c.restore()
  }
  return {
    get active(){return live.size>0},
    has(id:number){return live.has(id)||!!g.states.get(id).burn},
    before(id:number){
      const hit=live.get(id)
      if(hit)return beforeContact(age,hit,g.arena.shown[id],g.states.get(id).armor??0)
    },
    begin(dt:number){
      visible=false
      clock+=dt/1000
      for(const [id,hit] of live){
        hit.painted=false
        // Formation.reset recycles dead slots. Keep only the original position
        // during the brief fade, never sample a replacement or a hero slot.
        if(!g.arena.hero(id)&&!g.arena.shown[id]){
          if(age>=veilContact+.28)live.delete(id)
          continue
        }
        const p=g.field.points[id]
        if(p)hit.anchor={...p}
      }
    },
    paint,
    finish(c:Pen,dt:number,damage:(p:Circle,age:number,hit:Hit)=>void){
      for(const [id,hit] of live){
        const p=hit.anchor
        if(!p)continue
        // A lethal tick may remove the unit before the flame has risen.
        const r=p.r*(g.arena.hero(id) ? .89:136/173)
        if(!hit.painted){
          c.save()
          c.translate(p.x,p.y)
          if(!g.arena.shown[id])c.globalAlpha*=Math.max(0,1-(age-veilContact)/.28)
          paint(c,id,r,r)
          c.restore()
        }
        damage({x:p.x,y:p.y-r*.12,r:r*.57},(age-veilContact)*1000,hit)
      }
      const running=visible||live.size>0
      age+=dt/1000
      if(age>=veilEnd)live.clear()
      return running
    }
  }
}
