import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'

const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function setup(first,second=[]){
  const deck=ids=>[...ids,...Array(15).fill(67)].reverse().map(card)
  const g=new Match(deck(first))
  g.random=()=>.99999
  g.startDuel(deck(first),deck(second))
  const layout=()=>g.layout(390,844,read(null,'phone'))
  const settle=()=>{
    for(let i=0;i<16;i++){
      layout()
      g.field.advance(500)
      g.play.advance(500)
      g.advance(500)
    }
    assert.ok(!g.locked&&!g.play.active)
  }
  function cast(n,to){
    const item=g.hand.cards.find(x=>x.card.releaseId===card(n).releaseId)
    assert.ok(g.cast(item.id,to))
    settle()
  }
  function pass(){
    assert.ok(g.turn())
    settle()
    g.hand.setMana(10)
  }
  g.hand.setMana(10)
  return {g,a:g.arena,cast,pass,settle}
}

test('064 + 050 + 052 · heal survivors, skip lethal, grow once per other full heal',()=>{
  const {a,cast,settle}=setup([64])
  const ids=[50,52,76,67].map((n,i)=>a.insert(card(n),i))
  settle()
  cast(64)
  assert.deepEqual(a.row(0),ids.slice(0,3))
  assert.deepEqual(a.row(0).map(id=>[a.shown[id],a.maxHealth(id)]),[[13,13],[13,13],[7,7]])
})

test('017 + 063 + 075 · both owners draw after the marked death',()=>{
  const {g,a,cast,pass}=setup([],[17,63])
  const id=a.insert(card(75),0)
  g.states.grant(id,card(75).abilities)
  pass()
  cast(17,id)
  const remaining=g.duel.players.map(p=>p.remaining)
  cast(63,id)
  assert.deepEqual(g.duel.players.map(p=>p.remaining),remaining.map(n=>n-1))
  assert.equal(g.graveyard.length,1)
})

test('026 + 055 · last visible play before reveal and actual last play afterwards',()=>{
  const {g,a,cast,pass}=setup([41,26],[55,41,55,41])
  const hero=a.ownHero
  a.hurt(hero,20)
  cast(41,a.enemyHero)
  cast(26)
  pass()
  cast(55)
  assert.equal(g.hand.cards.at(-1).card.releaseId,'VB2-041')
  cast(41,hero)
  cast(55)
  assert.equal(g.hand.cards.at(-1).card.releaseId,'VB2-026')
  cast(41,hero)
  assert.equal(a.shown[hero],7)
  pass()
  assert.ok(!g.states.get(hero).damageGuard)
})

test('023 + 028 + 022 + 025 · one freeze reward, school price survives seat changes',()=>{
  const {g,a,pass,settle,cast}=setup([],[28,22,25])
  a.insert(card(67),0)
  a.insert(card(76),1)
  pass()
  const hero=a.ownHero
  a.insert(card(23),0)
  settle()
  const b=g.layout(390,844,read(null,'phone')),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
  settle()
  assert.equal(g.states.get(hero).armor,2)
  for(const id of [...a.row(1),a.enemyHero])assert.ok(g.states.get(id).freeze)
  cast(22,a.enemyHero)
  assert.equal(g.hand.mana,2)
  cast(25)
  assert.equal(g.hand.mana,1)
  const shard=g.hand.cards.at(-1).card
  assert.equal(shard.releaseId,'VB2-022')
  pass()
  pass()
  assert.equal(g.hand.cost(shard),0)
  cast(22,a.enemyHero)
  assert.equal(g.hand.cost(card(22)),2)
})

// Characterization pending the design decision on ownership after a temporary steal.
test('057 + 039 · portal currently returns a borrowed unit to its controller',()=>{
  const {g,a,cast,pass}=setup([],[57,39])
  const id=a.insert(card(76),0)
  pass()
  cast(57,id)
  cast(39,id)
  const hand=g.hand,returned=hand.cards.at(-1).card
  assert.equal(returned.releaseId,'VB2-076')
  assert.equal(hand.cost(returned),5)
  pass()
  assert.deepEqual([a.row(0),a.row(1)],[[],[]])
  assert.equal(g.opposingHand,hand)
  assert.equal(g.graveyard.length,0)
})
