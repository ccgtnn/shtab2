import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {releaseDecks,shuffleSource} from '../src/release/duelDecks.ts'

const pool=discoveryCatalog({})
const [recruit,blade,captain]=[1,3,7].map(n=>pool.find(c=>c.releaseId==='VB2-00'+n))
function layout(g){
  const b=g.layout(390,844,read(null,'phone'))
  g.motion.place(g.hand.cards,b.hand,b.cards)
  g.field.advance(1000)
  return b
}
function pass(g){
  assert.ok(g.turn())
  layout(g)
}
function setup(){
  const g=new Match(pool),deck=releaseDecks(pool)[0].cards
  g.startDuel(deck,deck,shuffleSource('46'))
  for(let i=0;i<9;i++)pass(g)
  drop(g,recruit)
  drop(g,recruit)
  pass(g)
  drop(g,captain)
  drop(g,recruit)
  pass(g)
  pass(g)
  assert.ok(g.equip(instance(g,blade)))
  layout(g)
  return g
}
function instance(g,card){return g.hand.cards.find(c=>c.card===card).id}
function drop(g,card){
  const b=layout(g),p=g.field.expanded().at(-1)
  assert.ok(g.aim(instance(g,card),p,true,b)&&g.drop(p,b))
  layout(g)
  g.play.advance(3000)
  g.advance(1)
  layout(g)
}
function hit(g,to){
  const a=g.arena,h=a.ownHero
  const slot=g.gear.slot(0),powers=a.row(0).map(id=>a.power(id))
  assert.ok(g.attack(h,to))
  const t=g.strike.hit.times.contact
  g.advance(t-1)
  assert.equal(g.gear.slot(0),slot)
  assert.deepEqual(a.row(0).map(id=>a.power(id)),powers)
  assert.ok(!g.turn())
  g.advance(5000)
  layout(g)
  assert.ok(!g.canAttack(h))
}
test('Hounds · weapon package matches the release catalog',()=>{
  for(const c of [recruit,blade,captain])assert.deepEqual([c.faction,c.archetype],['legions','hounds'])
  assert.deepEqual([recruit,blade,captain].map(c=>[c.name,c.kind,c.cost,c.attack,c.health??c.durability,c.rarity]),[
    ['Новобранец Гончих','creature',1,2,1,'common'],
    ['Штурмовой клинок','weapon',2,2,2,'common'],
    ['Капитан абордажников','creature',4,4,4,'epic']
  ])
})
test('Hounds · overlapping kills, break, separate expirations and unarmed rally',()=>{
  const g=setup(),a=g.arena,h=a.ownHero
  const powers=()=>[h,...a.row(0)].map(id=>a.power(id))
  assert.deepEqual(powers(),[2,4,3])
  for(const remaining of [1,0]){
    hit(g,a.row(1)[0])
    assert.equal(g.gear.slot(0)?.remaining??0,remaining)
    assert.deepEqual(powers(),remaining?[3,5,4]:[2,5,3])
    assert.equal(a.shown[h],26+remaining*2)
    pass(g)
    assert.deepEqual(a.row(1).map(id=>a.power(id)),[4,remaining?3:2])
    assert.equal(a.power(a.ownHero),0)
    assert.equal(a.power(h),remaining?3:1)
    pass(g)
  }
  assert.deepEqual(powers(),[1,4,2])
  hit(g,a.enemyHero)
  assert.equal(a.shown[a.enemyHero],29)
  assert.deepEqual(powers(),[1,5,3])
  pass(g)
  pass(g)
  assert.deepEqual(powers(),[0,4,2])
  assert.ok(!g.canAttack(h))
  assert.equal(g.history.lines().filter(l=>l.includes('Сломано оружие')).length,1)
  assert.equal(g.history.lines().filter(l=>l.includes('до конца вашего следующего хода')).length,2)
})
test('Hounds · blocked hit spends durability and rallies once, silence stops the next rally',()=>{
  const g=setup(),a=g.arena,[leader,unit]=a.row(0),target=a.row(1)[0]
  g.states.grant(target,{divine:true})
  hit(g,target)
  assert.equal(a.shown[target],1)
  assert.equal(a.power(target),2)
  assert.equal(a.power(a.ownHero),2)
  assert.equal(a.power(unit),4)
  assert.equal(g.gear.slot(0).remaining,1)
  pass(g)
  pass(g)
  g.states.silence(leader)
  hit(g,a.enemyHero)
  assert.equal(a.power(unit),2)
  assert.equal(a.power(a.ownHero),0)
})
test('Hounds · later recruits miss the rally, the other weapon belongs to the other seat',()=>{
  const g=setup(),a=g.arena,h=a.ownHero
  assert.ok(!g.attack(h,a.row(0)[0]))
  assert.equal(g.gear.slot(0).remaining,2)
  hit(g,a.enemyHero)
  drop(g,recruit)
  assert.deepEqual(a.row(0).map(id=>a.power(id)),[5,4,3])
  pass(g)
  assert.ok(g.equip(instance(g,blade)))
  assert.ok(g.attack(a.ownHero,h))
  g.advance(5000)
  layout(g)
  assert.deepEqual(a.row(1).map(id=>a.power(id)),[4,3,3])
  assert.deepEqual([0,1].map(seat=>g.gear.slot(seat).remaining),[1,1])
  pass(g)
  hit(g,a.enemyHero)
  assert.deepEqual(a.row(0).map(id=>a.power(id)),[5,3,3])
  assert.deepEqual(a.row(1).map(id=>a.power(id)),[3,3])
  assert.equal(a.power(h),0)
})
