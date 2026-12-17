import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {samples} from '../src/arena/spells.ts'
import {protectionDemo} from '../src/arena/stateDemo.ts'

function setup(...spells){
  const g=new Match(spells.map(art=>({kind:'spell',art,...samples[art]})))
  protectionDemo(g)
  g.layout(1280,720,read(null))
  return {g,a:g.arena,e:g.arena.row(1)}
}

test('both shields hold through windup, break at contact and prevent lethal damage once',()=>{
  const {g,a,e}=setup()
  assert.ok(g.attack(1,e[2]))
  const ms=g.strike.hit.times.contact
  g.advance(ms-1)
  assert.ok(g.states.get(1).divine&&g.states.get(e[2]).divine)
  g.advance(1)
  assert.ok(!g.states.get(1).divine&&!g.states.get(e[2]).divine)
  assert.deepEqual([a.shown[1],a.shown[e[2]]],[6,2])
  assert.equal(g.log[0].match(/щит снят/g).length,2)
  g.advance(1500)
  assert.ok(!g.canAttack(1)&&g.attack(0,e[2]))
  g.advance(1500)
  assert.deepEqual([a.shown[0],a.shown[e[2]]],[2,0])
})

test('barrier permits targeting, retaliation and repeated hits, then expires before the other turn',()=>{
  const {g,a,e}=setup('spark','spark')
  assert.ok(g.attack(0,e[6]))
  g.advance(1000)
  assert.equal(a.shown[0],3)
  assert.ok(g.cast(1,e[6]))
  g.advance(1500)
  assert.equal(a.shown[e[6]],1)
  assert.ok(g.states.get(e[6]).divine&&g.states.get(e[6]).barrier)
  assert.ok(g.turn())
  assert.ok(!g.states.get(e[6]).barrier&&!g.states.get(e[4]).barrier)
  assert.ok(g.states.get(e[6]).divine)
  assert.ok(g.turn()&&g.cast(2,e[6]))
  g.advance(1500)
  assert.ok(!g.states.get(e[6]).divine)
  assert.equal(a.shown[e[6]],1)
})

test('zero damage, rejected commands and a hero without retaliation preserve a shield',()=>{
  const {g,a}=setup()
  assert.equal(g.states.protection(1,0),undefined)
  assert.ok(!g.attack(1,0))
  assert.ok(g.attack(1,a.enemyHero))
  g.advance(1500)
  assert.ok(g.states.get(1).divine)
  assert.equal(a.shown[a.enemyHero],19)
})

test('tempest resolves protection per contact and reports mixed outcomes',()=>{
  const {g,a,e}=setup('tempest')
  assert.ok(g.cast(1))
  g.advance(749)
  assert.ok(g.states.get(e[2]).divine)
  g.advance(1)
  assert.deepEqual(e.map(id=>a.shown[id]),[2,4,2,3,3,5,1])
  assert.ok(!g.states.get(e[2]).divine&&g.states.get(e[6]).divine)
  assert.equal(g.log[0].match(/неуязвимость/g).length,2)
  assert.match(g.log[0],/№3 — щит снят/)
  assert.equal(g.hand.mana,0)
})

for(const kind of ['spark','bolt','judgment','meteor','fireball','chain']){
  test(kind+' consumes shield without damage, and reset clears defense',()=>{
    const {g,a,e}=setup(kind)
    assert.ok(g.cast(1,e[2]))
    g.advance(3500)
    assert.equal(a.shown[e[2]],2)
    assert.ok(!g.states.get(e[2]).divine)
    assert.match(g.log[0],/щит снят/)
    assert.equal(g.hand.mana,6-samples[kind].cost)
    g.reset()
    assert.deepEqual(g.states.get(e[6]),{})
  })
}
