import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {actions,execute,layout,observe,settle} from '../src/ai/simulator.ts'
import {evaluate,plan} from '../src/ai/tactics.ts'
import {carry} from '../src/ai/future.ts'

const pool=discoveryCatalog({})
const card=n=>pool.find(c=>c.art==='vb2-0'+n)
function game(n,deck=Array(12).fill(card(21))){
  const g=new Match([],100,pool)
  g.startDuel(deck,deck,()=>.999)
  while(g.hand.cards.length)g.hand.remove()
  g.hand.add(card(n))
  g.hand.setMana(card(n).cost)
  g.player.powerUsed=true
  assert.ok(settle(g))
  return g
}
const choose=g=>plan(observe(g)).steps[0]
function simulate(g){
  const before=observe(g),after=observe(before),move=choose(g)
  assert.equal(move?.kind,'cast')
  assert.ok(execute(after,move,layout(after))&&settle(after,move))
  return {after,value:carry(before,after,move)}
}

test('Opponent hand copy uses only the public count and stays anonymous',()=>{
  const g=game(53)
  g.random=()=>assert.fail('live RNG')
  g.duel.rival.deckSnapshot=()=>assert.fail('hidden deck')
  const {after}=simulate(g)
  assert.equal(after.hand.cards[0].card.name,'?')
  assert.deepEqual(actions(after),[])
  while(g.opposingHand.cards.length)g.opposingHand.remove()
  assert.equal(choose(g),undefined)
})
test('Discounted search credits only received cards, including a single school',()=>{
  const one=simulate(game(40))
  assert.ok(one.value>0)
  assert.equal(one.after.hand.cards.length,1)
  const both=game(40,[card(42),...Array(11).fill(card(21))])
  const two=simulate(both)
  assert.equal(two.value,2*one.value)
  assert.equal(two.after.hand.cards.length,2)
  while(both.hand.cards.length<10)both.hand.add(card(44))
  assert.equal(simulate(both).value,one.value)
  assert.equal(choose(game(40,Array(12).fill(card(44)))),undefined)
})
test('Inversion cannot inflate a spent unit but still enables lethal',()=>{
  const g=game(47),a=g.arena
  const id=placeCreated(g,{...card(48),attack:1,health:8},true)
  layout(g)
  assert.equal(choose(g),undefined)
  g.justSummoned.delete(id)
  a.spent.delete(id)
  a.hurtHero(a.enemyHero,22)
  const p=plan(observe(g))
  assert.ok(p.lethal)
  assert.deepEqual(p.steps.map(s=>s.kind),['cast','attack'])
})
test('Expiring attack is usable in combat but does not persist in board value',()=>{
  const g=game(47),a=g.arena
  const id=placeCreated(g,{...card(48),attack:2,health:5},true)
  const base=evaluate(g)
  g.states.grant(id,{turnAttack:3,deltas:[{owner:a.ownHero,duration:'turn',attack:2,health:0}]})
  assert.equal(a.power(id),7)
  assert.equal(evaluate(g),base)
  g.states.grant(id,{attackBonus:1})
  assert.ok(evaluate(g)>base)
})
test('Temporary group health expires without erasing a lasting bonus',()=>{
  const g=game(47),a=g.arena
  const id=placeCreated(g,{...card(48),attack:2,health:5},true)
  const effect={action:'groupStats',target:'allUnits',attack:0,health:2}
  g.states.modify([id],{...effect,duration:'board'},a.ownHero)
  const base=evaluate(g)
  g.states.modify([id],{...effect,duration:'turn'},a.ownHero)
  assert.equal(a.shown[id],9)
  assert.equal(evaluate(g),base)
  g.states.endTurn([id])
  assert.equal(a.shown[id],7)
  assert.equal(evaluate(g),base)
})
test('Inversion stays in the search alongside four ordinary attacks',()=>{
  const g=game(47),a=g.arena
  for(let i=0;i<4;i++)a.insert({...card(48),attack:1,health:i?2:9},i,true)
  a.hurtHero(a.enemyHero,18)
  const result=plan(observe(g))
  assert.ok(result.lethal)
  assert.ok(result.steps.some(s=>s.kind==='cast'))
})
