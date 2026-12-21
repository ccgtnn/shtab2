import test from 'node:test'
import assert from 'node:assert/strict'
import {decision} from '../src/lab/decisions.ts'
import {train} from '../src/lab/train.ts'
import {game} from '../src/lab/series.ts'
import {scheduled} from '../src/lab/schedule.ts'
import {startScenario} from '../src/lab/strategyCases.ts'
import {observe,actions} from '../src/ai/simulator.ts'
import {features,initial,predict} from '../src/ai/model.ts'
import {simulate} from '../src/ai/finish.ts'

function danger(){
  const g=observe(startScenario({hp:5,allies:[[10,5]],foes:[[5,2]]}))
  const [face,trade]=actions(g)
  return {g,face,trade}
}
test('a losing reply reverses a greedy choice regardless of which action was taken',()=>{
  const {g,face,trade}=danger()
  const pair=decision(g,'ice',face)
  assert.deepEqual(pair,decision(g,'ice',trade))
  assert.deepEqual(pair.preferred,features(simulate(g,trade).game,'ice'))
  assert.deepEqual(pair.other,features(simulate(g,face).game,'ice'))
  assert.equal(g.arena.row(1).length,1)
  assert.equal(decision(g,'ice',undefined),undefined)
})
test('pairwise gradient rewards a better decision even in a loss and rejects a bad one in a win',async()=>{
  const {g,face}=danger(),pair=decision(g,'ice',face)
  const m=initial('ice'),x=features(g,'ice')
  for(const y of [0,1]){
    const base=await train(m,[{x,y}])
    const next=await train(m,[{x,y,pair}])
    const gap=model=>predict(model,pair.preferred)-predict(model,pair.other)
    assert.ok(gap(next)>gap(base))
    assert.deepEqual(await train(m,[{x,y,pair:undefined}]),base)
  }
})
test('extra labels never change play or enter exhibition games',()=>{
  function play(peeks,mode){
    const it=game(scheduled(1,321,2,1,true),[null,null],12,peeks,mode)
    let step=it.next()
    while(!step.done)step=it.next()
    return step.value
  }
  const off=play(),on=play(undefined,'own')
  assert.deepEqual(off.record,on.record)
  assert.deepEqual(off.samples,on.samples.map(({pair,...s})=>s))
  const pairs=on.samples.filter(s=>s.pair)
  assert.ok(pairs.length&&pairs.every(s=>s.seat===1))
  assert.equal(new Set(pairs.map(s=>s.x[1])).size,pairs.length)
  assert.deepEqual(play([{percent:50,memory:true},{percent:0,memory:false}],'both').samples,[])
})
test('skip equivalent outcomes, peeks, and decisions that depend on a draw',()=>{
  const equal=observe(startScenario({allies:[[2,3],[2,3]]}))
  const cast=actions(equal).find(m=>m.to===equal.arena.enemyHero)
  assert.equal(decision(equal,'ice',cast),undefined)
  const source=startScenario({hp:5,allies:[[10,5]],foes:[[5,2]],hidden:[41]})
  source.random=()=>assert.fail('live random')
  const seen=observe(source,new Set([source.duel.rival.hand.cards[0].id]))
  assert.equal(decision(seen,'ice',actions(seen)[0]),undefined)
  const draw=observe(startScenario({mana:2,hand:[117],allies:[[2,3]],foes:[[5,3]]}))
  const spell=actions(draw).find(m=>m.kind==='cast')
  assert.ok(spell)
  assert.equal(decision(draw,'ice',spell),undefined)
})
