import type {Arena} from '../animation/arena.ts'
import {Formation} from '../animation/reflow.ts'
import {board,type Options} from './layout.ts'
import type {Circle} from '../scene/aim.ts'

export class BattleFormation {
  private rows=new Map<number,Circle[]>()
  private enemies:Circle[]=[]
  private arena:Arena
  readonly field:Formation
  constructor(arena:Arena){
    this.arena=arena
    this.field=new Formation(arena,(n,side)=>side?this.enemies:this.rows.get(n)!)
  }
  layout(w:number,h:number,s:Options,rows:number[][],hand:number,reflow:boolean,newUnits?:ReadonlyMap<number,number>,activeTop=false){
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
    return b
  }
}
