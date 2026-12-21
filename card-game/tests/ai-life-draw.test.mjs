import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {execute,layout,observe,settle} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

const pool=discoveryCatalog({})
const expensive=pool.find(c=>c.art==='vb2-cult-08')
function game(size=30){
  const g=new Match([],100,pool),deck=Array(size).fill(expensive)
  g.startDuel(deck,deck,()=>.999,['cult','cult'])
  g.hand.setMana(2)
  layout(g)
  return g
}
const decide=g=>plan(observe(g))
test('Spare mana buys one draw before passing, then the bot replans',()=>{
  const g=game(),move=decide(g).steps[0]
  assert.deepEqual(move,{kind:'power',to:-1})
  assert.ok(execute(g,move,layout(g))&&settle(g,move))
  assert.equal(g.hand.cards.length,5)
  g.hand.setMana(2)
  assert.deepEqual(decide(g).steps,[])
})
test('Draw reserve respects mana, health, opposing attacks, next draw and fatigue',()=>{
  for(const change of [
    g=>g.hand.setMana(1),
    g=>g.arena.hurt(g.arena.ownHero,17),
    g=>{while(g.hand.cards.length<9)g.hand.add(expensive)},
    g=>{const id=placeCreated(g,{kind:'creature',art:'06',name:'Threat',attack:6,health:2,cost:8},false)
      g.states.grant(id,{windfury:true})
      g.arena.hurt(g.arena.ownHero,12)}
  ]){
    const g=game()
    change(g)
    layout(g)
    assert.deepEqual(decide(g).steps,[])
  }
  assert.deepEqual(decide(game(6)).steps,[])
})
test('A healthy hero can draw with eight cards and three left in the deck',()=>{
  const g=game(7)
  g.arena.hurt(g.arena.ownHero,16)
  while(g.hand.cards.length<8)g.hand.add(expensive)
  layout(g)
  assert.equal(decide(g).steps[0]?.kind,'power')
})
test('A winning attack takes priority over a spare draw',()=>{
  const g=game()
  const id=placeCreated(g,{kind:'creature',art:'06',name:'Attacker',attack:3,health:2,cost:1},true)
  g.justSummoned.delete(id)
  g.arena.spent.delete(id)
  g.arena.hurt(g.arena.enemyHero,27)
  layout(g)
  const result=decide(g)
  assert.ok(result.lethal)
  assert.equal(result.steps[0].kind,'attack')
})
