import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/options.ts'
import {samples} from '../src/arena/spells.ts'

function game(...kinds){
  const g=new Match(kinds.map(art=>({kind:'spell',art,...samples[art]})))
  g.layout(1280,720,read(null))
  return g
}

test('rotation keeps live rows, mana, HP and history independently of saved counts',()=>{
  const g=game('spark','bolt')
  const a=g.arena
  assert.equal(a.baseHP[a.enemyHero],24)
  assert.ok(g.cast(1,a.enemyHero))
  g.advance(50)
  const phone=read('{"ally":3,"foe":5,"hand":8}','phone')
  const b=g.layout(390,844,phone)
  assert.deepEqual(b.sides.map(s=>s.row.length),[7,4])
  assert.deepEqual([phone.ally,phone.foe,phone.hand],[3,5,8])
  g.advance(1200)
  assert.deepEqual([g.hand.cards.length,g.hand.mana,a.shown[a.enemyHero],g.log.length],[1,5,23,1])
})

test('a second command can replace a released strike without repeating its damage',()=>{
  const g=game('spark'),hero=g.arena.enemyHero
  assert.ok(g.attack(0,hero))
  g.advance(g.strike.hit.times.release-1)
  assert.ok(!g.cast(1,hero))
  g.advance(1)
  assert.ok(g.strike&&!g.locked)
  assert.ok(g.cast(1,hero))
  assert.ok(!g.strike)
  g.advance(2000)
  assert.equal(g.arena.shown[hero],20)
  assert.equal(g.log.length,2)
  assert.ok(!g.canAttack(0))
})

test('late meteor visuals survive a rejected command and yield to a valid attack',()=>{
  const g=game('meteor','bolt'),hero=g.arena.enemyHero
  const unit=g.arena.row(1)[1]
  g.states.grant(unit,{divine:true})
  assert.ok(g.cast(1,unit))
  g.advance(919)
  assert.ok(!g.turn()&&!g.attack(0,hero))
  g.advance(281)
  assert.ok(!g.cast(2,unit))
  assert.ok(g.casting&&!g.locked)
  assert.ok(g.attack(0,hero))
  g.advance(2000)
  assert.equal(g.arena.shown[hero],21)
  assert.equal(g.log.length,2)
})

test('pending chain links block commands between hits',()=>{
  const g=game('chain'),hero=g.arena.enemyHero
  assert.ok(g.cast(1,hero))
  for(let i=0;i<13;i++){
    g.advance(100)
    assert.ok(g.locked&&!g.turn()&&!g.attack(0,hero))
  }
  g.advance(2000)
  assert.equal(g.log[0].split(' → ').length,5)
  g.reset()
  assert.deepEqual(g.log,[])
  assert.ok(!g.locked&&!g.casting)
})
