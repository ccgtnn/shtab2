import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {actions,execute,layout,settle} from '../src/ai/simulator.ts'
import {playDecks} from '../src/release/duelDecks.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {checkDeck} from '../src/domain/deckBuilder.ts'
import {heroFace} from '../src/shared/heroFace.ts'

const pool=discoveryCatalog({})
const card=n=>pool.find(x=>x.cardId==='VB-B2000'+(120+n))
function game(n){
  const g=new Match([],100,pool)
  g.startDuel(Array(20).fill(card(n)),Array(20).fill(card(9)),()=>0)
  g.hand.setMana(10)
  layout(g)
  return g
}
function add(g,n,enemy=false){
  const id=placeCreated(g,card(n),true)
  if(enemy){
    g.arena.takeControl(id,1)
    g.justSummoned.delete(id)
  }
  return id
}
function play(g,to=-1){
  const b=layout(g)
  const move=actions(g).find(x=>x.id===g.hand.cards[0].id&&x.to===to)
  assert.ok(move&&execute(g,move,b)&&settle(g,move))
}
test('Sowing checks the old field, token returns for zero and enters tired',()=>{
  for(const occupied of [0,1,6]){
    const g=game(10)
    for(let i=0;i<occupied;i++)add(g,9)
    play(g)
    assert.equal(g.hand.cards.length,occupied?3:4)
    const troops=g.arena.row(0).slice(occupied)
    assert.equal(troops.length,occupied===6?1:2)
    for(const id of troops){
      const c=g.arena.card(id)
      assert.deepEqual([c.tribe,c.cost,c.art,g.canAttack(id)],['spore',0,'vb2-growth-23',false])
    }
  }
})
test('Pollinator targets another ally, never an enemy or itself',()=>{
  const g=game(11),a=g.arena
  const own=add(g,9),foe=add(g,9,true)
  layout(g)
  assert.ok(!actions(g).some(x=>x.kind==='summon'&&x.to===foe))
  play(g,own)
  assert.deepEqual([a.power(own),a.shown[own],a.power(foe)],[2,2,1])
})
test('Collective mind counts current attack exactly one and caps draw at three',()=>{
  for(const count of [0,1,5]){
    const g=game(12)
    for(let i=0;i<count;i++)add(g,9)
    add(g,11)
    g.states.boost(add(g,9),1)
    play(g)
    assert.equal(g.hand.cards.length,3+Math.min(3,count))
  }
})
test('Mycelium buffs four spores and loses its aura when silenced',()=>{
  const g=game(16),a=g.arena
  play(g)
  const [id,...spores]=a.row(0)
  assert.equal(spores.length,4)
  for(const x of spores)assert.deepEqual([a.power(x),a.shown[x]],[3,3])
  g.states.silence(id)
  for(const x of spores)assert.deepEqual([a.power(x),a.shown[x]],[1,1])
})
test('Thorns chooses one damage branch, resolves draw once after contact',()=>{
  for(const draw of [true,false]){
    const g=game(17),id=add(g,6,true)
    layout(g)
    assert.ok(!g.cast(1,g.arena.enemyHero)&&g.cast(1,id))
    const q=g.decisions.pending
    assert.ok(q&&g.decisions.answer(q,draw?null:0))
    assert.ok(!g.decisions.answer(q,0)&&settle(g))
    assert.deepEqual([g.arena.shown[id],g.hand.cards.length],[draw?7:5,draw?4:3])
  }
})
test('Adaptation and Predator stack hero attack for one turn, armor persists',()=>{
  const g=game(18),a=g.arena,h=a.ownHero
  assert.equal(heroFace(g.player,0),'vb2-growth-21')
  assert.ok(g.usePower()&&!g.usePower())
  play(g)
  assert.deepEqual([a.power(h),g.states.get(h).armor,g.hand.mana],[5,5,5])
  assert.ok(g.attack(h,a.enemyHero)&&settle(g))
  assert.ok(g.turn())
  assert.deepEqual([a.power(h),g.states.get(h).armor],[0,5])
})
test('Acid rain counts only actual enemy deaths, including when the victim has a rattle',()=>{
  const g=game(19),a=g.arena
  add(g,9,true)
  add(g,11,true)
  g.states.grant(add(g,11,true),{divine:true})
  add(g,6,true)
  play(g)
  assert.equal(a.row(0).length,2)
  assert.equal(a.row(1).length,3)
  assert.ok(a.row(0).every(id=>a.card(id).tribe==='spore'))
})
test('Recycling gives tokens to the controller and respects capacity',()=>{
  for(const enemy of [false,true])for(const count of [1,7]){
    const g=game(20),a=g.arena
    const to=add(g,6,enemy)
    for(let i=1;i<count;i++)add(g,11,enemy)
    play(g,to)
    assert.equal(a.row(enemy?1:0).filter(id=>a.card(id).tribe==='spore').length,count===7?1:2)
    assert.equal(a.row(enemy?0:1).length,0)
  }
})
test('Growth presets cover all 20 cards and use only legal copies',()=>{
  const decks=playDecks(pool).filter(d=>d.faction==='growth')
  assert.equal(decks.length,2)
  assert.equal(new Set(decks.flatMap(d=>d.cards.filter(c=>c.faction==='growth'))).size,20)
  for(const d of decks)assert.ok(checkDeck({...d,ids:d.cards.map(c=>c.cardId)},pool).ready)
})

test('Queen summons on owner turn end and mutation expires without removing permanent buffs',()=>{
  const g=game(15),a=g.arena
  const id=add(g,14)
  play(g)
  assert.deepEqual([a.power(id),a.shown[id]],[4,7])
  assert.ok(g.turn()&&settle(g))
  assert.equal(a.row(1).length,3)
  assert.ok(g.turn()&&settle(g))
  assert.equal(a.row(0).length,3)
  g.hand.add(card(13))
  g.hand.setMana(3)
  assert.ok(g.cast(g.hand.cards.at(-1).id))
  assert.equal(a.power(id),6)
  assert.ok(g.turn())
  assert.equal(a.power(id),4)
  assert.equal(a.row(1).length,5)
})
