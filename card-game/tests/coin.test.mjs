import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {coin} from '../src/release/coin.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {observe,execute,layout,settle} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

const deck=Array(30).fill({name:'Страж',description:'',art:'06',kind:'creature',attack:3,health:3,cost:2})
function game(){
  const g=new Match([])
  g.startDuel(deck,deck,()=>.5)
  return g
}
const coins=hand=>hand.cards.filter(x=>x.card.cardId===coin.cardId)
function play(g,move){
  assert.ok(execute(g,move,layout(g))&&settle(g,move))
}
test('coin is a free extra spell for seat two, outside decks and discovery, once per match',()=>{
  const g=game()
  assert.ok(!discoveryCatalog({}).some(c=>c.cardId===coin.cardId))
  for(const p of g.duel.players){
    assert.equal(p.remaining,26)
    assert.equal(p.hand.cards.length,4+p.seat)
    assert.equal(coins(p.hand).length,p.seat)
  }
  const hidden=observe(g).duel.rival.hand
  assert.equal(hidden.cards.length,5)
  assert.equal(coins(hidden).length,0)
  assert.ok(g.turn()&&g.turn()&&g.turn())
  assert.equal(coins(g.hand).length,1)
  assert.equal(g.hand.cost(coins(g.hand)[0].card),0)
  g.startDuel(deck,deck)
  assert.equal(coins(g.duel.rival.hand).length,1)
})
test('bot plans coin into a two-cost summon on its first turn',()=>{
  const g=game()
  assert.ok(g.turn())
  g.player.powerUsed=true
  const line=plan(observe(g))
  assert.deepEqual(line.steps.map(s=>s.kind),['cast','summon'])
  assert.equal(line.steps[0].id,coins(g.hand)[0].id)
  play(g,line.steps[0])
  assert.equal(g.hand.mana,2)
  assert.equal(g.player.maximum,1)
  play(g,plan(observe(g)).steps[0])
  assert.equal(g.hand.mana,0)
  assert.equal(g.arena.row(0).length,1)
})
for(const mana of [1,9,10])test('coin respects mana cap and expires after turn at '+mana,()=>{
  const g=game()
  assert.ok(g.turn())
  g.hand.setMana(mana)
  play(g,{kind:'cast',id:coins(g.hand)[0].id,to:-1})
  assert.equal(g.hand.mana,Math.min(mana+1,10))
  assert.equal(g.player.maximum,1)
  assert.ok(g.turn())
  assert.equal(g.hand.mana,2)
  assert.ok(g.turn())
  assert.equal(g.hand.mana,2)
  assert.equal(coins(g.hand).length,0)
})
