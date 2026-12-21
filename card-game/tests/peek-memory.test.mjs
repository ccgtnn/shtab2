import assert from 'node:assert/strict'
import test from 'node:test'
import {peekTurn} from '../src/ai/peek.ts'
import {observe,glimpsed} from '../src/ai/simulator.ts'
import {recording,restore,advance} from '../src/lab/positions.ts'
import {game} from '../src/lab/series.ts'
import {scheduled} from '../src/lab/schedule.ts'

function setup(){
  const g=restore(recording(418,'ice','machine'))
  const h=g.duel.rival.hand
  while(h.cards.length>2)h.remove()
  return g
}
test('remember only surviving instances, sample the whole hand and forget on rematch',()=>{
  let value=0
  const see=peekTurn(50,()=>value,true,0)
  const g=setup(),h=g.duel.rival.hand
  const first=h.cards[0]
  assert.deepEqual(glimpsed(see(g)),[first.card])
  advance(g,null)
  assert.deepEqual(glimpsed(see(g)),[])
  advance(g,null)
  value=.99
  assert.equal(glimpsed(see(g)).length,2)
  h.replace(first.id,first.card)
  assert.equal(glimpsed(see(g)).length,1)
  assert.equal(glimpsed(see(setup())).length,1)
  assert.equal(glimpsed(observe(g)).length,0)
})
const peek=[{percent:50,memory:true},{percent:0,memory:false}]
function play(pair,settings){
  const it=game(pair,[null,null],12,settings)
  let step=it.next()
  while(!step.done)step=it.next()
  return step.value
}
test('experimental series repeat without producing training samples',()=>{
  const pair=scheduled(0,313,2,5,false)
  const first=play(pair,peek)
  assert.equal(first.samples.length,0)
  assert.deepEqual(play(pair,peek).record,first.record)
  assert.ok(play(pair).samples.length)
})

import {experiment,matchView} from '../src/lab/matchPeek.ts'

test('only manual competition accepts advantages, both seats follow A and B',()=>{
  for(const mode of ['train','paths','qualify','league'])assert.equal(experiment(mode,peek),undefined)
  assert.equal(experiment('match',[peek[1],peek[1]]),undefined)
  assert.throws(()=>experiment('match',[{percent:100},peek[1]]))
  for(const seat of [0,1]){
    const g=setup(),view=matchView({seat,seed:100},experiment('match',peek))
    assert.equal(glimpsed(view(g)).length>0,seat===0)
    advance(g,null)
    assert.equal(glimpsed(view(g)).length>0,seat===1)
  }
})
test('a repeated glimpse does not double-count a card or force a new one',()=>{
  const g=setup(),view=peekTurn(50,()=>0,true,0)
  const first=glimpsed(view(g))[0]
  advance(g,null)
  advance(g,null)
  g.duel.rival.hand.remove()
  assert.deepEqual(glimpsed(view(g)),[first])
})
