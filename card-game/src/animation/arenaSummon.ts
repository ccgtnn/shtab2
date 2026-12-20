import {nextElapsed,holdTime} from './cardExit.ts'
import {entrancePlan} from './cardSummon.ts'
import type {Hand,Card,Creature} from '../domain/cards.ts'
import type {Point} from '../scene/aim.ts'
import type {Arena} from './arena.ts'
import type {HandMotion} from './hand.ts'
import type {HandArea} from './handLayout.ts'
import type {Formation} from './reflow.ts'
import {arrival,CardCarry,insertion,nearestSlot,type Arrival,type Variant} from './summon.ts'

export class ArenaSummon extends CardCarry {
  private arena:Arena
  private field:Formation
  readonly motion:HandMotion
  private cursor?:Point
  private slot=-1
  minY=0
  maxY?:number
  arrival?:Arrival
  clock=0
  arriving?:number
  variantFor:(card:Card)=>Variant=card=>entrancePlan(card).variant
  constructor(arena:Arena,field:Formation,motion:HandMotion){
    super()
    this.arena=arena
    this.field=field
    this.motion=motion
  }
  get active(){return !!(this.floating||this.arrival)}
  get gap(){return this.slot<0?undefined:this.field.expanded()[this.slot]}
  available(hand:Hand,id:number){
    return !this.arrival&&this.arena.canInsert(0)&&!!hand.creature(id)
  }
  aim(hand:Hand,id:number,p:Point,touch:boolean,area:HandArea){
    const view=this.motion.views.get(id)
    if(!view||!this.available(hand,id)||this.drag&&this.drag.id!==id){
      this.cancel()
      return false
    }
    this.area=area
    this.returning=undefined
    this.drag??={...view.pose,id,card:view.card.card,angle:0}
    this.pointer=this.anchor(p,touch)
    this.cursor=p
    this.sync()
    return true
  }
  sync(){
    if(this.arrival&&this.arriving!==undefined)this.arrival.unit.pose=this.field.points[this.arriving]
    const p=this.cursor
    if(!p)return
    let slot=-1
    if(p.y>=this.minY&&p.y<(this.maxY??this.field.height)&&p.x>=0&&p.x<=this.area.w&&this.arena.canInsert(0)){
      const points=this.field.expanded()
      // The standalone workshop has no player halves and still uses the row.
      slot=this.maxY===undefined?insertion(points,p):nearestSlot(points,p.x)
    }
    this.slot=slot
    this.field.preview(slot)
  }
  reclaim(id:number){
    if(this.returning?.id===id)this.returning=undefined
  }
  cancel(){
    if(this.drag)this.returning=this.drag
    this.drag=this.cursor=undefined
    this.slot=-1
    this.field.preview(-1)
  }
  reset(){
    this.preview=undefined
    this.cancel()
    this.returning=this.arrival=this.arriving=undefined
  }
  preview?:{source:number,slot:number,id:number,card:Creature}
  drop(hand:Hand,p:Point,defer=false){
    const from=this.drag
    if(!from)return false
    this.cursor=p
    this.sync()
    const pose=this.gap
    const card=hand.creature(from.id)
    if(!pose||!card||card!==from.card){this.cancel();return false}
    // Reserve only a render ID. No row, hand or mana mutation while aiming.
    if(defer)this.preview={source:this.arena.shown.length,slot:this.slot,id:from.id,card}
    const id=this.preview?.source??hand.summon(from.id,unit=>this.arena.insert(unit,this.slot))
    if(id===undefined){
      this.cancel()
      return false
    }
    this.field.points[id]=pose
    this.arriving=id
    this.arrival=arrival({card:from.card,pose},from,this.variantFor(from.card),entrancePlan(card).duration)
    this.arrival.elapsed=-holdTime(from.card) || 0
    this.motion.consume(from.id)
    this.drag=undefined
    this.cancel()
    return true
  }
  advance(dt:number){
    if(this.drag)this.clock+=dt/1000
    this.advanceCarry(dt)
    this.sync()
    if(this.arrival&&(this.arrival.elapsed=nextElapsed(this.arrival,dt))>=this.arrival.duration){
      this.arrival=this.arriving=undefined
    }
  }
}
