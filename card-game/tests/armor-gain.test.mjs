import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {grantArmor} from '../src/arena/recipe.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {read} from '../src/arena/layout.ts'

const plates=discoveryCatalog({}).find(c=>c.releaseId==='VB2-009')
test('009 · both armor steps produce one +6 badge and a single gain cue',()=>{
  const g=new Match([plates])
  g.reset(0,1,1)
  g.layout(390,844,read(null,'phone'))
  const h=g.arena.ownHero
  assert.ok(g.cast(1))
  assert.equal(g.guards.get(h).amount,6)
  assert.equal(g.guards.takeCue(),false)
  g.advance(439)
  assert.equal(g.guards.takeCue(),false)
  g.advance(1)
  assert.equal(g.guards.takeCue(),true)
  assert.equal(g.guards.takeCue(),false)
  g.advance(179)
  assert.equal(g.guards.get(h).age,619)
  g.advance(1)
  assert.equal(g.guards.get(h),undefined)
})
test('armor follows hero identity on handoff, stays separate from healing and resets',()=>{
  const g=new Match([plates])
  g.startDuel(Array(8).fill(plates),Array(8).fill(plates))
  const a=g.arena
  grantArmor(g,'A',true,2)
  grantArmor(g,'B',false,3)
  assert.ok(g.turn())
  assert.equal(g.guards.get(a.ownHero).amount,3)
  assert.equal(g.guards.get(a.enemyHero).amount,2)
  g.advance(440)
  assert.ok(g.guards.takeCue())
  grantArmor(g,'C',true,1)
  assert.equal(g.guards.get(a.ownHero).amount,1)
  g.reset()
  assert.equal(g.guards.takeCue(),false)
  assert.equal(g.guards.get(a.ownHero),undefined)
})
