import {Fire} from '../animation/fire.ts'
import {presets} from '../animation/presets.ts'
import {Arena,type Hit} from '../animation/arena.ts'
import {ArenaSummon} from '../animation/arenaSummon.ts'
import {HandMotion} from '../animation/hand.ts'
import {Formation} from '../animation/reflow.ts'
import {Hand,type Card} from '../domain/cards.ts'
import {board,type Board,type Options} from './layout.ts'
import type {Circle} from '../scene/aim.ts'

export const sphereDamage=4
const stats=[4,6,2,5,3,7,1].map((health,i)=>({health,attack:[3,5,2,4,1,5,1][i]}))
// Session state is independent of the two saved layout profiles.
export class Match {
  readonly arena=new Arena(0)
  readonly fire=new Fire()
  private frame={width:0,height:0}
  private casting?:{rows:number[][],name:string,cost:number}
  get shot(){return this.fire.shots[0]}
  readonly motion=new HandMotion()
  private rows=new Map<number,Circle[]>()
  private enemies:Circle[]=[]
  readonly field=new Formation(this.arena,(n,side)=>side?this.enemies:this.rows.get(n)!)
  strike?:{hit:Hit,rows:number[][]}
  private reflow=false
  readonly play=new ArenaSummon(this.arena,this.field,this.motion)
  hand=new Hand()
  enemyTurn=false
  readonly log:string[]=[]
  readonly deck:readonly Card[]
  constructor(deck:readonly Card[]){this.deck=deck;this.reset()}
  reset(count=4,hand=10,foe=7){
    this.fire.clear()
    this.casting=undefined
    this.play.reset()
    this.strike=undefined
    this.reflow=false
    this.arena.setupRows(count,foe,stats,24)
    this.hand=new Hand()
    this.hand.setMana(6)
    this.deck.slice(0,hand).forEach(c=>this.hand.add(c))
    this.enemyTurn=false
    this.log.length=0
  }
  get locked(){return !!this.casting||!!this.strike||this.reflow||this.field.moving||this.arena.closed}
  ids(side:0|1){return this.casting?.rows[side]??this.strike?.rows[side]??this.arena.row(side)}
  canAttack(id:number){
    return !this.enemyTurn&&!this.locked&&!this.play.active&&this.arena.friendly(id)&&this.arena.ready(id)
  }
  attack(from:number,to:number){
    if(!this.canAttack(from)||!this.arena.attack(from,to))return false
    this.strike={hit:this.arena.tracks[0],rows:[this.arena.row(0),this.arena.row(1)]}
    return true
  }
  cast(id:number,to:number){
    if(this.locked||this.enemyTurn||this.play.active||this.hand.spell(id)!=='fireball')return false
    const card=this.hand.cards.find(item=>item.id===id)!.card
    if(!this.hand.play(id,()=>this.fire.start(this.arena,this.field.points,'fireball',to,1,presets.medium,undefined,sphereDamage)))return false
    this.casting={rows:[this.arena.row(0),this.arena.row(1)],name:card.name,cost:card.cost}
    this.motion.consume(id)
    return true
  }
  private advanceFire(dt:number){
    const cast=this.casting!
    while(dt>0&&this.shot){
      const step=this.fire.boundary(dt,this.arena)
      for(const hit of this.arena.advance(step)){
        const victim=hit.to===this.arena.enemyHero?'герой':'отряд'
        this.log.unshift(cast.name+' · −'+cast.cost+' маны · '+victim+' −'+hit.pulse!.damage)
      }
      this.fire.advance(step,this.arena,this.field.points,this.frame)
      dt-=step
    }
    if(this.shot)return false
    this.reflow=cast.rows[1].length!==this.arena.row(1).length
    this.casting=undefined
    return true
  }
  advance(dt:number,sound?:(hit:Hit,contact:boolean)=>void){
    if(this.casting)return this.advanceFire(dt)
    if(!this.strike)return false
    const {hit,rows}=this.strike
    for(const contact of this.arena.advance(dt,h=>sound?.(h,false))){
      sound?.(contact,true)
      const target=hit.to===this.arena.enemyHero?'герою':'отряду'
      this.log.unshift('Удар по '+target+' −'+this.arena.power(hit.from)+(hit.counter?' · ответ −'+hit.counter:''))
    }
    if(hit.elapsed<hit.times.end)return false
    this.reflow=rows.some((ids,i)=>ids.length!==this.arena.row(i?1:0).length)
    this.strike=undefined
    return true
  }
  turn(){
    if(this.play.active||this.locked)return false
    this.enemyTurn=!this.enemyTurn
    if(!this.enemyTurn){
      this.arena.spent.clear()
      this.hand.setMana(8)
    }
    return true
  }
  reason(id:number){
    const card=this.hand.cards.find(c=>c.id===id)?.card
    if(this.arena.closed)return 'Бой завершён'
    if(this.strike||this.reflow||this.field.moving&&!this.play.drag)return 'Идёт атака'
    if(this.enemyTurn)return 'Ход соперника'
    if(this.casting)return 'Идёт розыгрыш'
    if(!card)return 'Нет карты'
    if(this.play.arrival)return 'Идёт призыв'
    if(card.kind==='creature'&&!this.arena.canInsert(0))return 'В ряду уже семь отрядов'
    if(card.cost>this.hand.mana)return 'Недостаточно маны'
    return ''
  }
  layout(w:number,h:number,s:Options){
    const ally=this.ids(0).length
    const live={...s,ally,foe:this.ids(1).length,hand:this.hand.cards.length}
    const b=board(w,h,live)
    this.rows.clear()
    this.rows.set(ally,b.sides[1].row)
    if(ally<7)this.rows.set(ally+1,board(w,h,{...live,ally:ally+1}).sides[1].row)
    this.enemies=b.sides[0].row
    const old=this.field.points
    this.field.reset(w,b.hand.field,b.phone)
    for(const side of b.sides){
      this.ids(side.side).forEach((id,i)=>this.field.points[id]=this.reflow&&old[id]?old[id]:side.row[i])
      if(this.reflow)this.field.move(side.side,300,35)
    }
    this.reflow=false
    const enemy=b.sides[0]
    this.field.points[this.arena.enemyHero]={x:enemy.x,y:enemy.y,r:b.hero}
    const own=b.sides[1]
    this.field.points[this.arena.ownHero]={x:own.x,y:own.y,r:b.hero}
    this.frame={width:w,height:b.hand.field}
    this.fire.resize(this.arena,this.field.points,this.frame)
    this.play.minY=b.mid
    this.play.sync()
    return b
  }
  aim(id:number,p:{x:number,y:number},touch:boolean,b:Board){
    if(this.reason(id))return false
    return this.play.aim(this.hand,id,p,touch,b.hand)
  }
  drop(p:{x:number,y:number},b:Board){
    const drag=this.play.drag
    if(!drag||this.reason(drag.id)||p.y<b.mid||p.y>=b.hand.field||!this.play.drop(this.hand,p)){
      this.play.cancel()
      return false
    }
    this.log.unshift(drag.card.name+' · −'+drag.card.cost+' маны')
    return true
  }
}
