import test from 'node:test'
import assert from 'node:assert/strict'
import {features,schema,initial,hidden,validate,predict,adjustment} from '../src/ai/model.ts'
import {observe,actions} from '../src/ai/simulator.ts'
import {context,signature} from '../src/ai/priorities.ts'
import {startScenario,creature} from '../src/lab/strategyCases.ts'
import {train} from '../src/lab/train.ts'

const view=s=>observe(startScenario(s))
const input=g=>features(g,'ice')
const read=(g,key)=>input(g)[schema.indexOf(key)]
test('four old collisions differ only in the new inputs',()=>{
  for(const [a,b] of [
    [{allies:[[5,3,{windfury:true}],[1,3]]},{allies:[[5,3],[1,3,{windfury:true}]]}],
    [{mana:2,hand:[41],allies:[[0,3,{spellPower:1}]]},{mana:2,hand:[41],allies:[[0,3]]}],
    [{mana:2,hand:[41]},{mana:2,hand:[117]}],
    [{allies:[[5,3]]},{allies:[[5,3,{skipAttack:true}]]}]
  ]){
    const [x,y]=[a,b].map(s=>input(view(s)))
    assert.deepEqual(x.slice(0,67),y.slice(0,67))
    assert.notDeepEqual(x,y)
  }
})
test('remaining swings, taunt, discounts and spell power use the current position',()=>{
  const g=view({mana:1,allies:[[5,3,{windfury:true,spellPower:1}]],foes:[[1,2,{taunt:true}]],hand:[41]})
  assert.equal(read(g,'self.readyDamage'),10/30)
  assert.equal(read(g,'self.faceDamage'),0)
  g.attacks.record(g.arena.row(0)[0])
  assert.equal(read(g,'self.readyDamage'),5/30)
  assert.equal(read(g,'hand.bestBurn'),0)
  const card=g.hand.cards[0].card
  g.hand.add({...card,name:'?',cardId:'?'},-1)
  assert.equal(read(g,'hand.bestBurn'),4/10)
  assert.equal(read(view({mana:4,hand:[34]}),'hand.sweeps'),.1)
  assert.equal(read(view({mana:2,hand:[117],foes:[[1,2]]}),'hand.draw'),.1)
})
test('67-input specialist retains predictions and lesson distance, then learns new rows',async()=>{
  const g=view({allies:[[5,3,{windfury:true}],[1,3]],mana:2,hand:[41]})
  const m=initial('ice'),x=input(g),moves=actions(g),wanted=moves.at(-1)
  const example={x:context(g,x.slice(0,67)),move:signature(g,wanted)}
  const old={...m,rules:'VB-0.16.0',schema:schema.slice(0,67),w:m.w.slice(0,67*hidden),v:m.v.map(()=>.1),examples:[example]}
  const copy=validate(JSON.parse(JSON.stringify(validate(old))))
  assert.equal(predict(copy,x),predict(old,x.slice(0,67)))
  adjustment(copy,'ice').prioritize(g,moves)
  assert.equal(moves[0],wanted)
  assert.ok(copy.w.slice(67*hidden).every(v=>v===0))
  const next=await train(copy,[{x,y:1}])
  assert.ok(next.w.slice(67*hidden).some(v=>v!==0))
  assert.throws(()=>validate({...old,schema:old.schema.slice().reverse()}))
  assert.throws(()=>validate({...old,examples:[{...example,x:example.x.slice(1)}]}))
})

test('hand roles count instances, ignore hidden recipes and require legal plays',()=>{
  const unit={...creature(3,2,1),abilities:{taunt:true,charge:true}}
  const g=startScenario({mana:2,hand:[unit,110],foes:[[1,1],[2,2]],hidden:[41]})
  const x=input(observe(g))
  assert.equal(read(observe(g),'hand.boost'),.1)
  assert.equal(read(observe(g),'hand.guards'),.1)
  assert.equal(read(observe(g),'hand.charge'),.1)
  const h=g.duel.rival.hand
  h.replace(h.cards[0].id,unit)
  g.random=()=>assert.fail('live randomness')
  assert.deepEqual(input(observe(g,new Set([h.cards[0].id]))),x)
  const full=view({mana:1,hand:[unit],allies:Array(7).fill([1,1])})
  assert.equal(read(full,'hand.charge'),0)
  assert.equal(read(full,'hand.guards'),0)
})
