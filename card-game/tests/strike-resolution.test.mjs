import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {lifeDemo} from '../src/arena/stateDemo.ts'
import {lifeDelay} from '../src/animation/lifeTiming.ts'

function duel(speed=100){
  const g=new Match([],speed)
  lifeDemo(g)
  g.layout(1366,768,read(null))
  const a=g.arena
  assert.ok(g.attack(a.row(0)[0],a.row(1)[0]))
  return {g,a,hit:g.strike.hit}
}

test('contact precedes both healing cues, zero steps and resize never replay it',()=>{
  const {g,a,hit}=duel(50)
  const events=[]
  const tick=dt=>g.advance(dt,(_,contact)=>events.push(contact?'hit':'dash'),undefined,
    e=>events.push([e.hero,g.log.length]))
  tick(hit.params.windup)
  tick(hit.times.contact-hit.elapsed)
  assert.deepEqual(events,['dash','hit',[a.ownHero,1],[a.enemyHero,1]])
  g.layout(390,844,read(null,'phone'))
  tick(0)
  tick(lifeDelay(50)-1)
  assert.equal(g.turn(),false)
  assert.equal(g.log.length,1)
  assert.ok(tick(1))
  assert.equal(g.strike,undefined)
  assert.equal(g.log.length,3)
  tick(1000)
  assert.equal(events.length,4)
  assert.equal(g.log.length,3)
})

test('reset during incoming healing discards both pending deliveries',()=>{
  const {g,hit}=duel()
  g.advance(hit.times.contact)
  assert.equal(g.strike.healing.length,2)
  g.reset()
  g.arena.hurtHero(g.arena.ownHero,5)
  const before=g.arena.shown.slice()
  g.advance(5000)
  assert.deepEqual(g.arena.shown,before)
  assert.deepEqual(g.log,[])
})

test('hero weapon sees pre-contact health once, even across a long frame',()=>{
  const weapon={kind:'weapon',name:'A',art:'06',attack:5,cost:1,durability:2,description:''}
  const g=new Match([weapon]),a=g.arena
  g.layout(1366,768,read(null))
  assert.ok(g.equip(g.hand.cards[0].id))
  const target=a.row(1)[2],hp=a.shown[target],events=[]
  const strike=g.gear.strike.bind(g.gear)
  g.gear.strike=(game,hit,before)=>{
    events.push([before,a.shown[target],game.log.length])
    strike(game,hit,before)
  }
  assert.ok(g.attack(a.ownHero,target))
  g.advance(5000)
  g.advance(5000)
  assert.deepEqual(events,[[hp,0,2]])
  assert.equal(g.gear.slot(0).remaining,1)
})
