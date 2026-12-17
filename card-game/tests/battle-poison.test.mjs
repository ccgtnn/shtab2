import test from 'node:test'
import assert from 'node:assert/strict'
import {poisonDemo} from '../src/arena/stateDemo.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {battlePoison} from '../src/animation/poison.ts'
import {samples} from '../src/arena/spells.ts'

function setup(art='spark'){
  const g=new Match([{kind:'spell',art,...samples[art]}])
  poisonDemo(g)
  g.layout(1280,720,read(null))
  return {g,a:g.arena,e:g.arena.row(1),s:g.states}
}

test('armor is spent at contact and poison kills only after filling, even across rotation',()=>{
  const {g,a,e,s}=setup()
  assert.ok(g.attack(0,e[1]))
  const {contact,end}=g.strike.hit.times
  g.advance(contact-1)
  assert.equal(s.get(e[1]).armor,2)
  g.advance(1)
  assert.deepEqual([a.shown[0],a.shown[e[1]],s.get(0).armor,s.get(e[1]).armor],[1,5,0,0])
  g.layout(390,844,read(null,'phone'))
  g.advance(battlePoison.zero-1)
  assert.equal(a.shown[e[1]],5)
  assert.ok(!g.turn()&&!g.attack(1,e[1]))
  g.advance(1)
  assert.equal(a.shown[e[1]],0)
  assert.ok(g.locked)
  assert.ok(g.advance(end-contact-battlePoison.zero))
  assert.equal(a.row(1).length,6)
  assert.match(g.log[0],/−2 брони −1 ОЗ · гибель от яда/)
})

for(const armor of [3,4]){
  test('full absorption with '+armor+' armor still allows poison',()=>{
    const {g,a,e,s}=setup()
    s.grant(e[0],{armor})
    assert.ok(g.attack(0,e[0]))
    g.advance(g.strike.hit.times.contact)
    assert.equal(a.shown[e[0]],4)
    assert.equal(s.get(e[0]).armor,armor-3)
    g.advance(5000)
    assert.equal(a.shown[e[0]],0)
    assert.match(g.log[0],/гибель от яда/)
  })
}

test('divine shield and barrier precede armor and poison',()=>{
  for(const index of [2,4]){
    const {g,a,e,s}=setup()
    const id=e[index],hp=a.shown[id]
    s.grant(id,{armor:1})
    assert.ok(g.attack(0,id))
    g.advance(4000)
    assert.equal(a.shown[id],hp)
    assert.equal(s.get(id).armor,1)
    assert.doesNotMatch(g.log[0],/яда/)
  }
})

test('even a lethally hit enemy returns poison through remaining health',()=>{
  const {g,a,e}=setup()
  assert.ok(g.attack(1,e[3]))
  g.advance(g.strike.hit.times.contact)
  assert.deepEqual([a.shown[1],a.shown[e[3]]],[2,0])
  g.advance(5000)
  assert.equal(a.shown[1],0)
  assert.match(g.log[0],/ответ −4 ОЗ · гибель от яда/)
})

test('simultaneous poison kills both once, including across a large time step',()=>{
  const {g,a,e,s}=setup()
  s.grant(e[1],{poison:true})
  assert.ok(g.attack(0,e[1]))
  g.advance(5000)
  assert.deepEqual([a.shown[0],a.shown[e[1]],g.log.length],[0,0,1])
  assert.equal(g.log[0].match(/гибель от яда/g).length,2)
  assert.deepEqual([a.row(0).length,a.row(1).length],[3,6])
})

test('hero armor absorbs spells, excess weapon damage never poisons heroes',()=>{
  const {g,a,s}=setup()
  assert.ok(g.cast(1,a.enemyHero))
  g.advance(1200)
  assert.equal(s.get(a.enemyHero).armor,2)
  assert.ok(g.attack(0,a.enemyHero))
  g.advance(4000)
  assert.equal(a.shown[a.enemyHero],23)
  assert.equal(s.get(a.enemyHero).armor,0)
  assert.doesNotMatch(g.log[0],/яда/)
})

test('tempest consumes each armor value separately and cannot inherit poison',()=>{
  const {g,a,e,s}=setup('tempest')
  assert.ok(g.cast(1))
  g.advance(3000)
  assert.deepEqual([s.get(e[0]).armor,s.get(e[1]).armor],[2,0])
  assert.deepEqual(e.map(id=>a.shown[id]),[4,6,2,3,3,5,0])
  assert.doesNotMatch(g.log[0],/яда/)
})

test('restart during poison invalidates delayed death and armor',()=>{
  const {g,a,e,s}=setup()
  assert.ok(g.attack(0,e[1]))
  g.advance(500)
  g.reset()
  g.advance(5000)
  assert.deepEqual([a.shown[e[1]],a.shown[0],g.log.length],[6,4,0])
  assert.deepEqual(s.get(0),{})
})

test('poisonous retaliation kills through armor even when no HP was lost',()=>{
  const {g,a,s,e}=setup()
  s.grant(1,{armor:8})
  assert.ok(g.attack(1,e[3]))
  g.advance(g.strike.hit.times.contact)
  assert.equal(a.shown[1],6)
  assert.equal(s.get(1).armor,4)
  g.advance(5000)
  assert.equal(a.shown[1],0)
  assert.match(g.log[0],/ответ −4 брони · гибель от яда/)
})
