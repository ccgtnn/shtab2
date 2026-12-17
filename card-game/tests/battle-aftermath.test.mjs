import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {aftermathDemo} from '../src/arena/stateDemo.ts'
import {read} from '../src/arena/layout.ts'
import {samples} from '../src/arena/spells.ts'

function setup(...spells){
  const g=new Match(spells.map(art=>({kind:'spell',art,...samples[art]})))
  aftermathDemo(g)
  const layout=()=>{
    g.layout(1280,720,read(null))
    g.field.advance(800)
  }
  layout()
  return {g,a:g.arena,s:g.states,e:g.arena.row(1),layout}
}

test('tempest processes both rattles in row order, then returns only the third enemy',()=>{
  const {g,a,s,e,layout}=setup('tempest')
  assert.ok(g.cast(1))
  g.advance(2000)
  assert.ok(g.aftermath&&g.locked&&!g.turn()&&!g.attack(1,e[0]))
  assert.deepEqual(g.ids(1),e)
  assert.deepEqual(a.row(1),[e[0],e[1],e[3],e[4],e[5]])
  assert.equal(s.get(a.ownHero).armor,2)
  g.layout(390,844,read(null,'phone'))
  g.advance(400)
  assert.equal(s.get(a.ownHero).armor,0)
  assert.equal(a.shown[e[2]],0)
  g.advance(700)
  assert.equal(a.shown[e[2]],1)
  assert.ok(g.locked)
  assert.ok(g.advance(2000))
  assert.deepEqual(g.log.slice(0,3).map(line=>line.match(/№(\d)/)[1]),['3','7','3'])
  layout()
  assert.deepEqual(a.row(1),e.slice(0,6))
  assert.ok(g.attack(1,e[2]))
  g.advance(4000)
  assert.equal(a.shown[a.ownHero],28)
  assert.equal(a.shown[e[2]],0)
  assert.equal(g.log.filter(line=>line.includes('Перерождение')).length,1)
})

test('reciprocal lethal hits resolve owner heroes separately and leave the ally tired',()=>{
  const {g,a,s,e}=setup()
  s.grant(2,{taunt:true})
  assert.ok(g.attack(2,e[2]))
  g.advance(5000)
  assert.deepEqual([a.shown[2],a.shown[e[2]],a.shown[a.enemyHero],s.get(a.ownHero).armor],[1,1,22,2])
  assert.deepEqual(s.get(2),{rattle:2})
  assert.ok(g.justSummoned.has(2)&&!g.canAttack(2))
  assert.ok(a.canTarget(e[2]))
  assert.equal(a.baseHP[2],2)
  assert.ok(g.turn()&&g.turn()&&g.canAttack(2))
})

test('a revived creature is targetable and a rattle damages the correct hero on each life',()=>{
  const {g,a,s,e}=setup('bolt','spark')
  s.grant(a.ownHero,{armor:1})
  assert.ok(g.cast(1,e[2]))
  g.advance(4500)
  assert.deepEqual([a.shown[a.ownHero],a.shown[e[2]]],[29,1])
  assert.ok(g.cast(2,e[2]))
  g.advance(4500)
  assert.deepEqual([a.shown[a.ownHero],a.shown[e[2]]],[27,0])
})

test('poison produces one rattle and one rebirth after the delayed death',()=>{
  const {g,a,s,e}=setup()
  s.grant(0,{poison:true})
  s.grant(e[1],{rattle:2,rebirth:true})
  assert.ok(g.attack(0,e[1]))
  g.advance(900)
  assert.equal(a.shown[e[1]],3)
  assert.ok(!g.aftermath)
  g.advance(7000)
  assert.equal(a.shown[e[1]],1)
  assert.equal(g.log.filter(line=>line.includes('Перерождение')).length,1)
  assert.equal(g.log.filter(line=>line.includes('хрип')).length,2)
})

test('restart cancels delayed impact and return',()=>{
  const {g,a,e,s}=setup('bolt')
  g.cast(1,e[2])
  g.advance(960)
  assert.ok(g.aftermath)
  g.reset()
  g.advance(5000)
  assert.equal(s.get(a.ownHero).armor,4)
  assert.deepEqual(g.log,[])
  assert.ok(!g.locked&&!g.aftermath)
})

test('one long frame produces the same results as short frames',()=>{
  function run(step){
    const {g,a,s}=setup('tempest')
    g.cast(1)
    for(let i=0;i<5000;i+=step)g.advance(step)
    return [g.log,a.shown,s.get(a.ownHero),a.row(1),g.locked]
  }
  assert.deepEqual(run(5000),run(10))
})

test('rebirth without a rattle restores the same slot exactly once',()=>{
  const {g,a,e,s}=setup('judgment','spark')
  assert.ok(g.cast(1,e[0]))
  g.advance(5000)
  assert.deepEqual(a.row(1),e)
  assert.equal(a.shown[e[0]],1)
  assert.equal(s.get(e[0]).rebirth,undefined)
  assert.ok(g.cast(2,e[0]))
  g.advance(5000)
  assert.equal(a.shown[e[0]],0)
  assert.equal(g.log.filter(line=>line.includes('Перерождение')).length,1)
})

test('a lethal rattle closes the battle without reviving units or accepting more input',()=>{
  const {g,a,e,s}=setup('bolt')
  s.grant(a.ownHero,{armor:0})
  a.hurtHero(a.ownHero,28)
  assert.ok(g.cast(1,e[2]))
  g.advance(5000)
  assert.ok(a.closed&&!g.turn()&&!g.attack(1,e[0]))
  assert.equal(a.shown[e[2]],0)
  assert.equal(a.shown[a.ownHero],0)
})
