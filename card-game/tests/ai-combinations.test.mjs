import test from 'node:test'
import assert from 'node:assert/strict'
import {position,recipe,unit} from './tacticsFixture.mjs'
import {observe,settle} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'
import {combinations} from '../src/ai/combinations.ts'

function hand(mana,pair=[21,25],life=30,attack=3){
  const g=position([[attack,4]],life,mana)
  g.player.maximum=mana
  g.player.powerUsed=true
  for(const n of pair)g.hand.add(recipe(n))
  return g
}
const moves=g=>plan(observe(g)).steps

test('save freeze across two mana refills then play it before the bonus draw',()=>{
  const g=hand(2,[21,25],30,2)
  const ids=g.hand.cards.map(c=>c.id)
  for(let i=0;i<2;i++){
    assert.deepEqual(moves(g),[])
    for(let j=0;j<2;j++){
      assert.ok(g.turn())
      assert.ok(settle(g))
    }
    while(g.hand.cards.length>2)g.hand.remove(g.hand.cards.at(-1).id)
    g.player.powerUsed=true
  }
  assert.equal(g.hand.mana,4)
  assert.deepEqual(moves(g).map(m=>m.id),ids)
})

test('freeze immediately against lethal even with a payoff next turn',()=>{
  const g=hand(3,[21,25],3)
  assert.equal(moves(g)[0].to,g.arena.row(1)[0])
})

test('no waiting beyond two turns, for a missing payoff or with a full hand',()=>{
  for(const g of [hand(3,[21,27]),hand(3,[21]),hand(3)]){
    if(g.hand.cards.length===2&&g.hand.cards[1].card.cost===3)
      for(let i=0;i<8;i++)g.hand.add({...unit(1,1),cost:9})
    assert.equal(moves(g)[0]?.id,g.hand.cards[0].id)
  }
})

test('a freeze discount makes the pair playable immediately',()=>{
  const g=hand(2,[22,21])
  assert.deepEqual(moves(g).map(m=>m.id),g.hand.cards.map(x=>x.id).reverse())
})

test('generated cards with different names and ids keep the same plan',()=>{
  const g=hand(3,[])
  for(const i of [25,21])g.hand.add({...recipe(i),name:'Новая карта',cardId:'new-'+i})
  assert.deepEqual(moves(g),[])
  g.hand.setMana(4)
  assert.deepEqual(moves(g).map(m=>m.id),g.hand.cards.map(x=>x.id).reverse())
})

test('a spare copy may be spent without breaking the pair',()=>{
  const g=hand(3,[21,21,25])
  const score=combinations(g)
  g.hand.remove(g.hand.cards[0].id)
  assert.equal(score(g).cost,0)
  g.hand.remove(g.hand.cards[0].id)
  assert.ok(score(g).cost>0)
})

test('burn setup loses its reserve cost when a burning target already exists',()=>{
  const g=hand(2,[29,33])
  const score=combinations(g)
  g.states.grant(g.arena.enemyHero,{burn:1})
  assert.equal(combinations(g),undefined)
  g.hand.remove(g.hand.cards[0].id)
  assert.ok(score(g).cost>0)
})

test('spend a freeze against a stronger threat instead of waiting two turns',()=>{
  const g=hand(2,[21,25],30,6)
  assert.equal(moves(g)[0].to,g.arena.row(1)[0])
})

test('explore a listener before its spell only for the matching school',()=>{
  const g=hand(4,[30,29])
  const score=combinations(g)
  g.hand.remove(g.hand.cards[0].id)
  assert.ok(score(g).priority>0)
  assert.equal(combinations(hand(4,[30,21])),undefined)
})

test('play the armor listener before freezing the opponent',()=>{
  const g=hand(3,[21,23])
  assert.deepEqual(moves(g).map(m=>m.id),g.hand.cards.map(x=>x.id).reverse())
})
