import type {Creature} from '../domain/cards.ts'
import {flightFrame} from '../scene/deckFlight.ts'
import {deckPoint} from './hud.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {Board} from './layout.ts'

type Flight={id?:number,owner:number,age:number,ms:number,card:Creature}
export function deckFlights(match:Match,art:Art){
  const live:Flight[]=[],ids=new Set<number>()
  match.deckInFlight=()=>live.length>0
  match.clearFlights=()=>{live.length=0;ids.clear()}
  match.onDeckArrival=(card,owner,id)=>{
    const motion=card.profile?.motion
    if(motion?.deckMode==='off'&&id!==undefined)return
    live.push({id,owner,card,age:-Math.min(6,live.length)*105,ms:motion?.deckMs??950})
    if(id!==undefined)ids.add(id)
  }
  function advance(dt:number){
    for(let i=live.length-1;i>=0;i--){
      const f=live[i],id=f.id
      if(id!==undefined&&match.arena.shown[id]&&!match.field.points[id])continue
      if((f.age+=dt)>=f.ms||id!==undefined&&!match.arena.shown[id]){
        if(id!==undefined)ids.delete(id)
        live.splice(i,1)
      }
    }
  }
  function paint(c:CanvasRenderingContext2D,b:Board,t:number,actors:ReturnType<Art['portraits']>){
    for(const {id,owner,age,ms,card} of live){
      const side=b.sides[owner===match.arena.ownHero?1:0]
      const to=id===undefined?undefined:match.field.points[id]
      if(id!==undefined&&!to)continue
      flightFrame(c,deckPoint(b,side),to,b.w,side.top,card.profile?.motion?.deckMode,age/ms,()=>{
        if(id===undefined||!to)return
        const layer=actors.unit(match.arena,id,side.side?'normal':match.readiness(id),match.states.get(id),t,false,to.r/173)
        layer(c,t,id)
      },()=>art.artwork.get(card)?.source.full??art.choiceSurface(card).source.full)
    }
    return live.length>0
  }
  return {advance,paint,ids,get active(){return live.length>0}}
}
