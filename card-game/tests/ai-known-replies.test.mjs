import test from 'node:test'
import assert from 'node:assert/strict'
import {startScenario,creature} from '../src/lab/strategyCases.ts'
import {observe} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

const charger={...creature(4,1,2),abilities:{charge:true}}
const guard={...creature(0,2,2),abilities:{taunt:true}}
function position(next=4){
  const g=startScenario({hp:6,rival:'flawless',next,mana:2,hand:[creature(6,6,2),guard]})
  g.duel.rival.hand.add(charger)
  g.duel.rival.hand.add(creature(1,1))
  g.random=()=>assert.fail('live randomness')
  return g
}
const see=g=>observe(g,new Set([g.duel.rival.hand.cards[0].id]))
test('reserve a guard against charge plus hero power only with enough mana and knowledge',()=>{
  const g=position(),[big,wall]=g.hand.cards
  const line=plan(see(g))
  assert.ok(line.visited<=96)
  assert.equal(line.steps[0].id,wall.id)
  assert.equal(plan(observe(g)).steps[0].id,big.id)
  assert.equal(plan(see(position(3))).steps[0].id,big.id)
  assert.equal(g.duel.rival.hand.cards.length,2)
  g.duel.rival.hand.replace(g.duel.rival.hand.cards[1].id,{...charger,attack:30,cost:0})
  assert.deepEqual(plan(see(g)),line)
})

import {counterplay} from '../src/ai/counterplay.ts'
import {replyView,glimpsed} from '../src/ai/simulator.ts'

function loss(options,cap=18){
  const g=startScenario(options)
  const view=observe(g,new Set(g.duel.rival.hand.cards.map(c=>c.id)))
  const search=counterplay(view,cap)
  let step=search.next()
  while(!step.done)step=search.next()
  assert.ok(step.value.visited<=cap)
  return step.value.loss
}

test('sweep before attacking, boost before both swings, and ignite before detonating',()=>{
  const sweep={hidden:[34],next:4,hp:5,allies:[[0,2,{taunt:true}]],foes:[[5,5]]}
  const boost={hidden:[110],next:2,hp:8,foes:[[2,3,{windfury:true}]]}
  const combo={hidden:[33,29],next:4,hp:4}
  for(const scenario of [sweep,boost,combo]){
    assert.equal(loss(scenario),200)
    assert.ok(loss({...scenario,next:scenario.next-1})<200)
  }
})
test('a replaced slot and a fresh draw never recover hidden information',()=>{
  const g=see(position()),hand=g.duel.rival.hand
  const copy=replyView(g)
  assert.equal(glimpsed(copy).length,0)
  assert.ok(copy.turn())
  assert.deepEqual(copy.hand.cards.map(x=>x.card.cost),[2,100,100])
  hand.replace(hand.cards[0].id,charger)
  assert.ok(replyView(g).duel.rival.hand.cards.every(x=>x.card.cost===100))
})
test('take a win before any reply and obey small search budgets',()=>{
  const g=position()
  g.arena.insert(creature(30,2),0,true)
  assert.ok(plan(see(g)).lethal)
  for(const budget of [12,32,48,96,512])assert.ok(plan(see(position()),budget).visited<=budget)
})
test('a nonlethal sweep costs more against fragile units than durable ones',()=>{
  const line={hidden:[34],next:4,allies:[[3,2],[3,2]]}
  assert.ok(loss(line)>loss({...line,allies:[[3,5],[3,5]]}))
})
