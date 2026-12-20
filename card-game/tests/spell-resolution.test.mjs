import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'

const pool=discoveryCatalog({})
function setup(number){
  const card=structuredClone(pool.find(c=>c.cardId==='VB-B2000'+number))
  const g=new Match([card,card],100,pool)
  g.reset(1,1,2)
  g.layout(390,844,read(null,'phone'))
  return {g,a:g.arena,step:card.recipe.effects[0].steps[0]}
}

for(const answer of [null,0])test('second volley waits for one decision, answer '+answer,()=>{
  const {g,a}=setup('014')
  const target=a.row(1)[1]
  assert.ok(g.cast(1))
  g.advance(5000)
  const offer=g.decisions.pending
  assert.ok(offer&&g.casting)
  const before=a.shown.slice()
  assert.equal(before[target],3)
  assert.equal(g.turn(),false)
  assert.equal(g.advance(5000),false)
  assert.deepEqual(a.shown,before)
  assert.ok(g.decisions.answer(offer,answer))
  assert.equal(g.decisions.answer(offer,0),false)
  g.advance(5000)
  assert.equal(a.shown[target],answer===null?3:1)
  assert.equal(g.states.get(a.ownHero).armor,answer===null?4:0)
  assert.equal(g.hand.mana,1)
  assert.equal(g.played.length,1)
  assert.ok(!g.casting&&!g.decisions.pending)
})

test('exact end of first spark launches the next step without advancing its clock',()=>{
  const {g,a,step}=setup('010')
  step.steps=[{op:'damage',amount:1},{op:'damage',amount:2}]
  const to=a.row(1)[1],events=[]
  const tick=dt=>g.advance(dt,h=>events.push(h.to))
  assert.ok(g.cast(1,to))
  tick(34+510)
  assert.equal(g.spells.remainder,0)
  assert.ok(g.casting)
  tick(0)
  tick(33)
  assert.deepEqual(events,[to])
  tick(1)
  assert.deepEqual(events,[to,to])
  assert.equal(a.shown[to],3)
  tick(510)
  assert.ok(!g.casting)
  assert.equal(g.played.length,1)
  assert.equal(g.hand.mana,4)
})
