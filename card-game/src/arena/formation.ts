import type {Arena} from '../animation/arena.ts'
import {Formation} from '../animation/reflow.ts'
import {board,type Options} from './layout.ts'
import type {Circle} from '../scene/aim.ts'

type Rows=readonly (readonly number[])[]
type Scene={
  rows:Rows
  visibleHand:number
  opposingHand:number
  aftermath?:{revealing:boolean,tokens:ReadonlyMap<number,number>}
}

export class BattleFormation {
  private requested=false
  get pending(){return this.requested}
  options?:Options
  frame={width:0,height:0}
  private rows=new Map<number,Circle[]>()
  private enemies:Circle[]=[]
  private arena:Arena
  readonly field:Formation
  constructor(arena:Arena){
    this.arena=arena
    this.field=new Formation(arena,(n,side)=>side?this.enemies:this.rows.get(n)!)
  }
  request(){this.requested=true}
  reset(){
    this.requested=false
    this.field.cancelMotion()
  }
  settle(rows:Rows){
    this.requested ||= rows.some((ids,i)=>{
      const live=this.arena.row(i?1:0)
      return ids.length!==live.length||ids.some((id,j)=>id!==live[j])
    })
  }
  ids(side:0|1,snapshot?:Rows,preview?:{slot:number,source:number}){
    const row=snapshot?snapshot[side].slice():this.arena.row(side)
    if(!side&&preview)row.splice(preview.slot,0,preview.source)
    return row
  }
  layout(w:number,h:number,s:Options,scene:Scene,activeTop=false){
    const {rows}=scene
    const hand=activeTop?scene.opposingHand:scene.visibleHand
    // Control can return before lethal burn. Keep the death row still until reveal.
    const reflow=this.requested&&(!scene.aftermath||scene.aftermath.revealing)
    const newUnits=scene.aftermath?.tokens
    const arena=this.arena
    const ally=rows[0].length
    const live={...s,ally,foe:rows[1].length,hand}
    const b=board(w,h,live,activeTop)
    this.rows.clear()
    this.rows.set(ally,b.sides[1].row)
    if(ally<7)this.rows.set(ally+1,board(w,h,{...live,ally:ally+1},activeTop).sides[1].row)
    this.enemies=b.sides[0].row
    const old=this.field.points
    this.field.reset(w,b.hand.field,b.phone)
    for(const side of b.sides){
      rows[side.side].forEach((id,i)=>this.field.points[id]=reflow&&!newUnits?.has(id)&&old[id]?old[id]:side.row[i])
      if(reflow)this.field.move(side.side,300,35)
    }
    const enemy=b.sides[0]
    this.field.points[arena.enemyHero]={x:enemy.x,y:enemy.y,r:b.hero}
    const own=b.sides[1]
    this.field.points[arena.ownHero]={x:own.x,y:own.y,r:b.hero}
    this.options=s
    this.frame={width:w,height:b.hand.field}
    this.requested=false
    return b
  }
}
