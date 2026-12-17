import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {lifeDemo} from '../src/arena/stateDemo.ts'
import {read} from '../src/arena/layout.ts'
function game(){
  const m=new Match(catalog())
  lifeDemo(m)
  m.layout(390,844,read(null,'phone'))
  return {m,a:m.arena,ally:m.arena.row(0),enemy:m.arena.row(1)}
}
for(const [slot,expected] of [[1,1],[2,2],[3,0],[4,0]])test('lifesteal, only HP actually removed on target '+slot,()=>{
  const {m,a,ally,enemy}=game()
  assert.ok(m.attack(ally[1],enemy[slot]))
  assert.equal(a.hp[a.ownHero],17)
  m.advance(5000)
  assert.equal(a.hp[a.ownHero],17+expected)
  m.advance(5000)
  assert.equal(a.hp[a.ownHero],17+expected)
})
test('each side heals once, including lethal retaliation, capped at missing health',()=>{
  const {m,a,ally,enemy}=game()
  a.hp[a.ownHero]=a.shown[a.ownHero]=29
  a.baseHP[a.ownHero]=40
  assert.ok(m.attack(ally[1],enemy[0]))
  m.advance(5000)
  assert.equal(a.hp[a.ownHero],30)
  assert.equal(a.hp[a.enemyHero],19)
  assert.equal(a.shown[enemy[0]],0)
})
test('poison kills do not turn remaining health into healing',()=>{
  const {m,a,ally,enemy}=game()
  assert.ok(m.attack(ally[2],enemy[5]))
  m.advance(5000)
  assert.equal(a.hp[a.ownHero],19)
  assert.equal(a.shown[enemy[5]],0)
})
test('armor-only damage and silence grant no healing, hero targets work',()=>{
  for(const mode of ['armor','silence','hero']){
    const {m,a,ally,enemy}=game()
    if(mode==='silence')m.states.silence(ally[0])
    assert.ok(m.attack(ally[0],mode==='armor'?enemy[1]:a.enemyHero))
    m.advance(5000)
    assert.equal(a.hp[a.ownHero],mode==='hero'?20:17)
  }
})
test('5 into 3 armor plus 2 health heals only 2 after arrival, even with a long frame',()=>{
  const {m,a,ally,enemy}=game()
  m.states.grant(enemy[2],{armor:3})
  const events=[]
  assert.ok(m.attack(ally[1],enemy[2]))
  m.advance(m.strike.hit.times.contact-1)
  assert.equal(a.shown[a.ownHero],17)
  m.advance(5000,undefined,undefined,e=>events.push(e.amount))
  assert.deepEqual(events,[2])
  assert.equal(a.shown[a.ownHero],19)
})
test('no overflow, revival or cosmetic event on a full hero',()=>{
  const {m,a,ally,enemy}=game()
  assert.equal(a.healHero(a.ownHero,100),13)
  assert.ok(m.attack(ally[0],enemy[2]))
  m.advance(5000,undefined,undefined,()=>assert.fail('no healing'))
  assert.equal(a.shown[a.ownHero],30)
  a.hurtHero(a.ownHero,30)
  assert.equal(a.healHero(a.ownHero,5),0)
})

for(const speed of [50,100,180])test('both heroes wait for incoming energy at speed '+speed,()=>{
  const m=new Match(catalog(),speed)
  lifeDemo(m)
  m.layout(390,844,read(null,'phone'))
  const a=m.arena, events=[]
  assert.ok(m.attack(a.row(0)[0],a.row(1)[0]))
  const hp=()=>[a.shown[a.ownHero],a.shown[a.enemyHero]]
  const delay=660*100/speed
  m.advance(m.strike.hit.times.contact+15,undefined,undefined,e=>events.push(e))
  assert.equal(events.length,2)
  assert.deepEqual(hp(),[17,16])
  m.advance(delay-16)
  assert.deepEqual(hp(),[17,16])
  assert.equal(m.log.length,1)
  assert.equal(m.turn(),false)
  m.advance(2)
  assert.deepEqual(hp(),[20,19])
  assert.equal(m.log.length,3)
  m.advance(3000)
  assert.deepEqual(hp(),[20,19])
})
test('reset clears healing still in flight',()=>{
  const {m,a,ally,enemy}=game()
  m.attack(ally[0],enemy[0])
  m.advance(m.strike.hit.times.contact+50)
  lifeDemo(m)
  m.advance(5000)
  assert.equal(a.shown[a.ownHero],17)
  assert.equal(m.log.length,0)
})
