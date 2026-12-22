import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {freezeHistory,iceDepth,iceChip} from '../src/animation/iceCrust.ts'

test('thaw survives a change of hand in the same duel, never a new match',()=>{
  const track=freezeHistory(),duel={},next={}
  assert.equal(track(duel,7,false,0),undefined)
  assert.deepEqual(track(duel,7,true,1),{action:'apply',start:1})
  assert.equal(track(duel,7,true,1.2).start,1)
  assert.equal(track(duel,2,false,2),undefined)
  assert.deepEqual(track(duel,7,false,3),{action:'remove',start:3})
  assert.equal(track(duel,7,false,3.2).start,3)
  assert.equal(track(next,7,false,3.3),undefined)
})
test('an uneven frost front reaches the centre and chips fall away under gravity',()=>{
  for(let i=0;i<35;i++){
    assert.equal(iceDepth(i,0),94)
    assert.ok(iceDepth(i,.5)>0&&iceDepth(i,.5)<94)
    assert.equal(iceDepth(i,1),0)
    assert.equal(iceChip(i,0).alpha,0)
    assert.equal(iceChip(i,1).alpha,0)
    assert.ok(iceChip(i,.8).y>iceChip(i,.4).y)
    assert.deepEqual(iceChip(i,.45),iceChip(i,.45))
  }
  assert.notEqual(iceDepth(1,.5),iceDepth(2,.5))
})
test('a PvE handoff preserves the frozen unit ID until its owner passes',()=>{
  const cards=Array(10).fill({kind:'creature',name:'Страж',art:'06',cost:1,attack:3,health:5})
  const game=new Match(cards),track=freezeHistory()
  game.startDuel(cards,cards)
  const layout=()=>game.layout(390,844,read(null,'phone'),game.duel.active.seat===1)
  const b=layout(),p=game.field.expanded()[0]
  game.motion.place(game.hand.cards,b.hand,b.cards)
  assert.ok(game.aim(1,p,true,b)&&game.drop(p,b))
  layout()
  game.play.advance(900)
  const id=game.arena.row(0)[0]
  const sample=t=>track(game.duel,id,!!game.states.get(id).freeze,t)
  sample(0)
  assert.ok(game.turn())
  layout()
  game.states.grant(id,{freeze:true})
  assert.equal(sample(1).action,'apply')
  assert.ok(game.turn())
  layout()
  assert.equal(sample(2).start,1)
  assert.ok(game.turn())
  layout()
  assert.deepEqual(sample(3),{action:'remove',start:3})
})
