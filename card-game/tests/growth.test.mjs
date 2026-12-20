import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {actions,execute,layout,settle,observe,answer} from '../src/ai/simulator.ts'
import {second} from '../src/release/second.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'

const card=n=>editedCard('VB-B2000'+(120+n),second.edits)
function game(n,tail=[],library=[]){
  const g=new Match([],100,library)
  const deck=[...tail,...Array(4).fill(card(n))]
  g.startDuel(deck,Array(20).fill(card(2)),()=>.999)
  g.random=()=>0
  g.hand.setMana(10)
  layout(g)
  return g
}
function cast(g){
  const id=g.hand.cards[0].id
  assert.ok(g.cast(id))
}
function summon(g){
  const b=layout(g),move=actions(g).find(x=>x.kind==='summon')
  assert.ok(move&&execute(g,move,b)&&settle(g,move))
}
function kill(g,id){
  const a=g.arena,rows=[a.row(0),a.row(1)]
  a.destroy(id)
  new Aftermath(g,rows).advance(g,5000)
}
test('Photosynthesis restores one up to ten without raising permanent mana',()=>{
  const g=game(1,[card(2)])
  cast(g)
  assert.equal(g.hand.mana,10)
  g.hand.setMana(0)
  cast(g)
  assert.deepEqual([g.hand.mana,g.player.maximum],[1,1])
  assert.ok(g.turn()&&g.turn())
  assert.equal(g.hand.mana,2)
})
test('Wild Growth checks the old maximum before adding an empty crystal',()=>{
  const g=game(3,[card(2)])
  g.player.maximum=9
  cast(g)
  assert.deepEqual([g.player.maximum,g.hand.mana,g.player.remaining],[10,7,1])
  cast(g)
  assert.deepEqual([g.player.maximum,g.hand.mana,g.player.remaining],[10,4,0])
})
test('Leech death pays current controller, never a silenced source',()=>{
  for(const rival of [true,false])for(const silence of [true,false]){
    const g=game(4),a=g.arena,id=placeCreated(g,card(4),true)
    if(rival)a.takeControl(id,1)
    if(silence)g.states.silence(id)
    kill(g,id)
    assert.deepEqual(g.duel.players.map(p=>p.maximum),[1+Number(!rival&&!silence),Number(rival&&!silence)])
  }
})
test('Bloom resolves exactly one choice after payment, including the AI at cap',()=>{
  for(const draw of [true,false]){
    const g=game(5,Array(4).fill(card(2)))
    g.player.maximum=draw?10:5
    cast(g)
    const q=g.decisions.pending
    assert.ok(q&&g.locked)
    assert.equal(g.hand.mana,5)
    assert.equal(answer(q),draw?null:0)
    assert.ok(g.decisions.answer(q,answer(q)))
    assert.equal(g.decisions.answer(q,0),false)
    assert.deepEqual([g.player.maximum,g.hand.cards.length],[draw?10:7,draw?6:3])
  }
})
test('Scout chooses among eligible deck positions only, with no fatigue on miss',()=>{
  const g=game(2,[card(6),card(1),card(7),card(4)])
  g.random=()=>.999
  kill(g,placeCreated(g,card(2),true))
  assert.equal(g.hand.cards.at(-1).card.name,card(6).name)
  assert.deepEqual(g.deckFor(true).map(x=>x.cost),[4,8,0])
  kill(g,placeCreated(g,card(2),true))
  kill(g,placeCreated(g,card(2),true))
  assert.equal(g.player.fatigue,0)
  assert.equal(g.player.remaining,2)
})
test('Gaia fills free slots with independent discounted catalogue rolls without touching decks',()=>{
  const pool=[card(6),card(7),card(8),{...card(1),cost:8}]
  const g=game(8,[card(1),card(2)],pool)
  const before=g.deckFor(true)
  let rolls=0
  g.random=()=>++rolls===2?.99:0
  const bot=observe(g)
  summon(bot)
  assert.equal(bot.hand.cards.length,10)
  summon(g)
  assert.equal(rolls,7)
  assert.equal(g.hand.cards.length,10)
  assert.deepEqual(g.deckFor(true),before)
  assert.equal(g.player.fatigue,0)
  assert.deepEqual(g.hand.cards.slice(3).map(x=>g.hand.cost(x.card)),[5,7,5,5,5,5,5])
  assert.equal(g.hand.cost(g.hand.cards[0].card),10)
  assert.equal(new Set(g.hand.cards.slice(3).map(x=>x.card)).size,7)
  assert.deepEqual(pool.map(c=>c.cost),[6,8,10,8])
})
test('Grove restores only its own hero on play',()=>{
  const g=game(6),a=g.arena
  a.hurt(a.ownHero,7)
  summon(g)
  assert.equal(a.shown[a.ownHero],a.maxHealth(a.ownHero)-2)
  assert.ok(g.states.get(a.row(0)[0]).taunt)
})
test('Leviathan heals after lethal creature contact including counterattacks',()=>{
  for(const counter of [true,false])for(const silent of [true,false]){
    const g=game(7),a=g.arena
    const big=placeCreated(g,card(7),true),small=placeCreated(g,card(6),true)
    const [from,to]=counter?[small,big]:[big,small]
    a.takeControl(to,1)
    g.justSummoned.clear()
    a.spent.clear()
    if(silent)g.states.silence(big)
    layout(g)
    assert.ok(g.attack(from,to)&&settle(g))
    assert.equal(a.shown[big],silent?4:7)
  }
})
test('Expansion recipes round trip, invalid death choices and random search flags fail',()=>{
  assert.deepEqual(readEdits(JSON.stringify({version:2,cards:second.edits})),second.edits)
  for(const n of [2,4]){
    const r=structuredClone(card(n).recipe)
    Object.assign(r.effects[0].steps[0],n===2?{random:1}:{mode:'choice',draw:2})
    assert.ok(!validRecipe(r))
  }
})

test('Gaia takes no cards from the deck even with only one eligible catalogue entry',()=>{
  const g=game(8,[card(7),card(6)],[card(1),card(6),card(8)])
  const deck=g.deckFor(true)
  summon(g)
  assert.deepEqual(g.deckFor(true),deck)
  assert.equal(g.hand.cards.length,10)
  assert.ok(g.hand.cards.slice(3).every(x=>x.card.cardId===card(8).cardId&&g.hand.cost(x.card)===7))
  for(const from of ['hand','history','deck']){
    const r=structuredClone(card(8).recipe)
    r.effects[0].steps[0].from=from
    assert.equal(validRecipe(r),false)
  }
})
