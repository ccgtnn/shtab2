import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {stateDemo} from '../src/arena/stateDemo.ts'
import {accepts} from '../src/arena/targets.ts'
import {samples} from '../src/arena/spells.ts'
import {read} from '../src/arena/layout.ts'

function setup(art='spark'){
  const g=new Match([{kind:'spell',art,...samples[art]}])
  stateDemo(g)
  g.layout(1280,720,read(null))
  return {g,a:g.arena,e:g.arena.row(1)}
}

test('only visible guards intercept attacks, never spells',()=>{
  const {g,a,e}=setup()
  g.states.grant(e[4],{taunt:true})
  g.states.grant(e[1],{taunt:true})
  for(const id of [...e,a.enemyHero]){
    assert.equal(accepts(g,'attack',id),[e[1],e[2]].includes(id))
    assert.equal(accepts(g,'harmful',id),id!==e[4])
  }
  assert.ok(!g.cast(1,e[4]))
  assert.equal(g.hand.mana,6)
  assert.ok(g.cast(1,a.enemyHero))
})

test('cloak breaks on successful attack only, surviving effects follow IDs across reflow',()=>{
  const {g,a,e}=setup()
  assert.ok(!g.attack(1,a.enemyHero))
  assert.ok(g.states.get(1).cloak&&g.canAttack(1))
  assert.ok(g.attack(1,e[2]))
  assert.ok(!g.states.get(1).cloak)
  g.advance(2000)
  g.layout(390,844,read(null,'phone'))
  g.field.advance(800)
  assert.deepEqual(g.states.get(e[2]),{})
  assert.equal(a.row(1)[3],e[4])
  assert.ok(!g.attack(3,e[4]))
  assert.ok(g.attack(3,a.enemyHero))
})

test('frozen units counterattack and thaw at the end of their own turn',()=>{
  const {g,a,e}=setup()
  assert.ok(!g.attack(0,e[2]))
  g.states.clear()
  g.states.grant(0,{freeze:true})
  g.states.grant(e[1],{freeze:true})
  assert.ok(g.attack(1,e[1]))
  g.advance(2000)
  assert.equal(a.shown[1],1)
  g.layout(1280,720,read(null))
  g.field.advance(800)
  assert.ok(g.turn())
  assert.ok(!g.states.get(0).freeze)
  assert.ok(g.states.get(e[1]).freeze)
  assert.ok(g.turn()&&g.canAttack(0))
  assert.ok(!g.states.get(e[1]).freeze)
})

test('tempest hits a hidden unit without revealing it',()=>{
  const {g,a,e}=setup('tempest')
  assert.ok(g.cast(1))
  g.advance(3000)
  assert.equal(a.shown[e[4]],1)
  assert.ok(g.states.get(e[4]).cloak)
})

test('chain cannot start on a cloaked enemy but can bounce to one',()=>{
  const {g,a,e}=setup('chain')
  g.reset(4,1,2)
  g.layout(1280,720,read(null))
  g.states.grant(e[1],{cloak:true})
  assert.ok(!g.cast(1,e[1]))
  assert.ok(g.cast(1,e[0]))
  g.advance(3000)
  assert.equal(a.shown[e[1]],4)
  assert.ok(g.states.get(e[1]).cloak)
})

test('new regular battles never inherit demo states',()=>{
  const {g,a,e}=setup()
  g.reset()
  assert.ok(g.canAttack(0)&&accepts(g,'attack',a.enemyHero))
  for(const id of [0,1,...e])assert.deepEqual(g.states.get(id),{})
})
