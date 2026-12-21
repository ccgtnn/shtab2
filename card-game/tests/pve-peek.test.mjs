import test from 'node:test'
import assert from 'node:assert/strict'
import {peekTurn} from '../src/arena/peek.ts'
import {observe,glimpsed,layout} from '../src/ai/simulator.ts'
import {recording,restore,advance} from '../src/lab/positions.ts'
import {forecastRisk} from '../src/ai/spellRisk.ts'
import {pairedRisk} from '../src/ai/replyOdds.ts'
import {plan} from '../src/ai/tactics.ts'

function duel(){
  const g=restore(recording(345,'ice','machine'))
  advance(g,null)
  return g
}
test('only PvE seat two can sample, once per turn, without using match RNG',()=>{
  const g=duel()
  const hand=g.duel.rival.hand
  g.random=()=>assert.fail('match RNG')
  const off=peekTurn(0,()=>assert.fail('disabled'))
  assert.equal(glimpsed(off(g)).length,0)
  const view=peekTurn(50,()=>0)
  const cards=glimpsed(view(g))
  assert.equal(cards.length,Math.ceil(hand.cards.length/2))
  assert.equal(glimpsed(observe(g)).length,0)
  assert.ok(view(g).duel.rival.hand.cards.every(x=>x.card.name==='?'))
  hand.remove(hand.cards[0].id)
  assert.equal(glimpsed(view(g)).length,cards.length-1)
  advance(g,null)
  assert.equal(glimpsed(view(g)).length,0)
  advance(g,null)
  assert.equal(glimpsed(view(g)).length,Math.ceil(g.duel.rival.hand.cards.length/2))
})
test('one card is not always seen at 10%, and an empty hand stays empty',()=>{
  const g=duel(),h=g.duel.rival.hand
  while(h.cards.length>1)h.remove()
  const counts=Array.from({length:100},(_,i)=>glimpsed(peekTurn(10,()=>i/100)(g)).length)
  assert.equal(counts.reduce((a,b)=>a+b),10)
  h.remove()
  assert.deepEqual(glimpsed(peekTurn(50)(g)),[])
})
test('known pair endpoints leave only the unknown partner to draw',()=>{
  assert.equal(pairedRisk([0,0],[3],2,4,20,2,2),20)
  assert.ok(Math.abs(pairedRisk([0,0],[3],2,4,20,1,1)-8)<1e-9)
  assert.equal(pairedRisk([0,0],[3],10,5,20,1,5),10)
})

import {creature,startScenario} from '../src/lab/strategyCases.ts'


test('a revealed six-damage spell changes face attack to a life-saving trade',()=>{
  const g=restore(recording(21,'hounds','machine'))
  advance(g,null)
  const a=g.arena,p=g.duel.rival
  for(const player of g.duel.players)while(player.hand.cards.length)player.hand.remove()
  p.maximum=3
  const spell=startScenario({hand:[42]}).hand.cards[0].card
  p.hand.add({...spell,name:'Другое имя',cardId:'example'})
  p.hand.add(creature(1,1))
  a.hurtHero(a.ownHero,23)
  a.insert(creature(4,4),0,true)
  const threat=a.spawnOpposite(creature(1,1))
  layout(g)
  const fair=observe(g),known=peekTurn(50,()=>0)(g),missed=peekTurn(50,()=>.99)(g)
  assert.equal(forecastRisk(known)(known,1),30)
  assert.equal(plan(fair).steps[0].to,a.enemyHero)
  assert.equal(plan(known).steps[0].to,threat)
  assert.deepEqual(plan(missed),plan(fair))
  assert.deepEqual(plan(observe(g)),plan(fair))
  const bot=a.ownHero
  advance(g,plan(known).steps[0])
  advance(g,null)
  advance(g,{kind:'cast',id:g.hand.cards[0].id,to:bot})
  assert.equal(a.shown[bot],1)
  assert.equal(a.row(0).length,0)
})

test('all percentages have exact expected coverage and sample without replacement',()=>{
  const g=duel(),hand=g.duel.rival.hand
  while(hand.cards.length)hand.remove()
  for(let i=1;i<=10;i++)hand.add(creature(i,1))
  for(const rate of [10,20,25,30,40,50]){
    let total=0
    for(let k=0;k<10;k++){
      const view=peekTurn(rate,()=>k/10)
      const seen=glimpsed(view(g))
      assert.equal(new Set(seen).size,seen.length)
      assert.deepEqual(glimpsed(view(g)),seen)
      total+=seen.length
    }
    assert.equal(total,rate)
  }
})
