import test from 'node:test'
import assert from 'node:assert/strict'
import {position,unit} from './tacticsFixture.mjs'
import {observe} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'
import {pressure} from '../src/ai/pressure.ts'

function race(life=20){
  const g=position([[5,4]],life),a=g.arena
  a.insert(unit(4,7),0,true)
  a.hurtHero(a.enemyHero,24)
  return g
}

test('force a response with a surviving attacker without claiming lethal',()=>{
  const g=race(),a=g.arena
  const choice=plan(observe(g))
  assert.equal(choice.steps[0].to,a.enemyHero)
  assert.equal(choice.lethal,false)
  assert.equal(a.shown[a.enemyHero],6)
  g.states.grant(a.enemyHero,{armor:5})
  assert.equal(plan(observe(g)).steps[0].to,a.row(1)[0])
})

test('a visible lethal counterattack overrides pressure',()=>{
  const g=race(5)
  assert.equal(plan(observe(g)).steps[0].to,g.arena.row(1)[0])
})

test('a cheap trade that kills the attacker removes the threat',()=>{
  const g=position([[5,4],[1,1]],20),a=g.arena
  a.insert(unit(4,1),0,true)
  a.hurtHero(a.enemyHero,24)
  assert.equal(plan(observe(g)).steps[0].to,a.row(1)[0])
})

test('estimate surviving swings with armor power, guard, shield and freeze',()=>{
  const g=position([[2,5]],4),a=g.arena,id=a.row(1)[0]
  g.player.faction='legions'
  g.hand.setMana(2)
  g.states.grant(id,{windfury:true})
  const protectedScore=pressure(g)
  g.player.powerUsed=true
  assert.ok(pressure(g)>protectedScore)
  g.states.grant(a.ownHero,{divine:true})
  assert.equal(pressure(g),0)
  g.states.grant(a.ownHero,{divine:false})
  const guard=a.insert(unit(1,1),0,false)
  g.states.grant(guard,{taunt:true})
  assert.equal(pressure(g),0)
  g.states.grant(guard,{taunt:false})
  assert.ok(pressure(g)>0)
  g.states.freeze(id)
  assert.equal(pressure(g),0)
})
