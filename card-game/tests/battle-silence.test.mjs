import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {silenceDemo} from '../src/arena/stateDemo.ts'
import {samples} from '../src/arena/spells.ts'
import {read} from '../src/arena/layout.ts'
import {accepts,spellTarget} from '../src/arena/targets.ts'
import {abilities} from '../src/arena/inspect.ts'

function setup(){
  const g=new Match(Array.from({length:4},()=>({kind:'spell',art:'silence',...samples.silence})))
  silenceDemo(g)
  g.layout(1280,720,read(null))
  return {g,a:g.arena,s:g.states,e:g.arena.row(1)}
}

test('silence targets both sides including friendly cloak, never heroes or hidden enemies',()=>{
  const {g,a,e}=setup()
  const policy=spellTarget('silence')
  for(const id of [a.ownHero,a.enemyHero,e[4],-1,90]){
    assert.ok(!accepts(g,policy,id)&&!g.cast(1,id))
  }
  assert.equal(g.hand.mana,6)
  assert.equal(g.hand.cards.length,4)
  for(const id of [0,2,e[0],e[2],e[3]])assert.ok(accepts(g,policy,id))
  assert.ok(!g.cast(1))
})

for(const [slot,status] of [[0,'divine'],[3,'barrier']]){
  test('removes '+status+' before damage exactly on impact',()=>{
    const {g,a,s,e}=setup(),id=e[slot],before=a.shown[id]
    assert.ok(g.cast(1,id))
    assert.equal(g.hand.mana,5)
    g.advance(159)
    assert.ok(s.get(id)[status]&&!g.turn())
    assert.equal(a.shown[id],before)
    g.layout(390,844,read(null,'phone'))
    g.advance(1)
    assert.ok(!s.get(id)[status]&&s.get(id).silenced)
    assert.equal(a.shown[id],before-1)
    g.advance(2000)
    assert.equal(g.log.length,1)
    assert.match(g.log[0],/немота −1/)
  })
}

test('silence removes only abilities present at contact and preserves armor for damage',()=>{
  const {g,a,e,s}=setup()
  assert.ok(g.cast(1,e[1]))
  g.advance(1000)
  assert.equal(a.shown[e[1]],6)
  assert.equal(s.get(e[1]).armor,1)
  assert.ok(!s.get(e[1]).poison)
  assert.match(abilities(s.get(e[1])),/Немота · Броня 1/)
  s.grant(e[1],{poison:true})
  assert.ok(s.get(e[1]).poison)
})

test('silenced guard stops protecting the hero and has a ghost shield',()=>{
  const {g,a,e,s}=setup()
  assert.ok(!g.attack(1,a.enemyHero))
  assert.ok(g.cast(1,e[2]))
  g.advance(1500)
  assert.ok(s.get(e[2]).suppressed&&!s.get(e[2]).taunt)
  assert.ok(g.attack(1,a.enemyHero))
})

test('a lethal shock cannot trigger a rattle or rebirth',()=>{
  const {g,a,e,s}=setup()
  assert.ok(g.cast(1,e[6]))
  g.advance(4000)
  assert.equal(a.row(1).length,6)
  assert.equal(s.get(a.ownHero).armor,4)
  assert.equal(g.log.length,1)
  assert.ok(!g.aftermath)
})

test('silence thaws an ally without refunding a spent attack or summon fatigue',()=>{
  const {g,a,s}=setup()
  assert.ok(!g.canAttack(0)&&g.cast(1,0))
  g.advance(1000)
  assert.ok(g.canAttack(0)&&!s.get(0).freeze)
  assert.equal(a.shown[0],4)
  assert.match(g.log[0],/союзник №1/)
  a.spent.add(2)
  g.justSummoned.add(2)
  assert.ok(g.cast(2,2))
  g.advance(1000)
  assert.ok(!s.get(2).cloak&&g.justSummoned.has(2)&&!g.canAttack(2))
})

test('restart cancels silence before contact',()=>{
  const {g,a,e,s}=setup()
  assert.ok(g.cast(1,e[2]))
  g.advance(100)
  g.reset()
  g.advance(2500)
  assert.deepEqual(s.get(e[2]),{})
  assert.equal(a.shown[e[2]],2)
  assert.deepEqual(g.log,[])
})
