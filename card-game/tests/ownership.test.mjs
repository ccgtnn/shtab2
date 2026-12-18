import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {selectFallen} from '../src/domain/effects/graveyard.ts'

const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function setup(spells,phone=true){
  const g=new Match([]),a=g.arena
  g.random=()=>.9999
  const filler=Array(16).fill(card(67))
  g.startDuel(filler,[...filler,...spells.map(card).reverse()])
  const owner=a.ownHero,hand=g.hand
  function insert(c){
    const id=a.insert(c,a.row(0).length)
    if(c.abilities)g.states.grant(id,c.abilities)
    return id
  }
  function settle(){
    for(let i=0;i<12;i++){
      g.layout(phone?390:1366,phone?844:768,read(null,phone?'phone':'desktop'))
      g.field.advance(500)
      g.advance(500)
    }
    assert.ok(!g.locked)
  }
  function pass(){
    assert.ok(g.turn())
    g.hand.setMana(10)
    settle()
  }
  function cast(id,to){
    assert.ok(g.cast(id,to))
    settle()
  }
  return {g,a,owner,hand,insert,pass,cast}
}

for(const phone of [false,true])test('057 + 039 · owner receives portal price across seat change · '+(phone?'phone':'desktop'),()=>{
  const {g,a,owner,hand,insert,pass,cast}=setup([57,39],phone)
  const id=insert(card(76))
  pass()
  cast(1,id)
  assert.ok(a.friendly(id))
  cast(2,id)
  const returned=hand.cards.at(-1).card
  assert.equal(returned.releaseId,'VB2-076')
  assert.equal(hand.cost(returned),5)
  assert.equal(g.hand.cards.length,3)
  assert.equal(a.room(1),7)
  pass()
  assert.equal(a.ownHero,owner)
  assert.equal(g.hand.cost(returned),5)
  assert.deepEqual([a.row(0),a.row(1),g.graveyard],[[],[],[]])
})

test('057 + 019 · full owner hand loses the card, no death, area still resolves',()=>{
  const {g,a,hand,insert,pass,cast}=setup([57,19])
  const id=insert(card(75)),other=insert(card(76))
  while(hand.cards.length<10)assert.ok(hand.add(card(67)))
  pass()
  cast(1,id)
  cast(2,id)
  assert.equal(a.shown[other],2)
  assert.equal(g.hand.cards.length,3)
  assert.equal(hand.cards.length,10)
  assert.equal(g.graveyard.length,0)
  assert.equal(a.room(1),6)
})

test('017 + 057 + 063 · controller gets draw and mark, owner gets grave entry',()=>{
  const {g,a,owner,insert,pass,cast}=setup([17,57,63])
  const id=insert(card(75))
  pass()
  cast(1,id)
  cast(2,id)
  const before=g.player.remaining
  cast(3,id)
  assert.equal(g.player.remaining,before-2)
  assert.equal(g.graveyard.length,1)
  assert.equal(g.graveyard[0].owner,owner)
  pass()
  const pick=side=>selectFallen(g.graveyard,a.ownHero,{side,order:'highest'},g.random)
  assert.equal(pick('ally').releaseId,'VB2-075')
  assert.equal(pick('enemy'),undefined)
})

test('035 · burning enemy relative to controller, self-return to owner',()=>{
  const {g,a,owner,hand,insert,pass,cast}=setup([57,63])
  const id=insert(card(35))
  g.states.grant(id,{copiedAttack:3})
  pass()
  g.states.grant(a.enemyHero,{burn:1})
  cast(1,id)
  cast(2,id)
  assert.equal(hand.cards.at(-1).card.releaseId,'VB2-035')
  assert.equal(g.graveyard[0].owner,owner)
  assert.equal(g.hand.cards.length,3)
})

test('059 · permanent capture transfers both hand and grave destinations',()=>{
  for(const spell of [39,63]){
    const {g,a,insert,pass,cast}=setup([59,spell])
    const id=insert(card(76))
    pass()
    cast(1,id)
    cast(2,id)
    if(spell===39)assert.equal(g.hand.cards.at(-1).card.releaseId,'VB2-076')
    else assert.equal(g.graveyard[0].owner,a.ownHero)
  }
})

test('065 · chained death of a borrowed unit still credits its owner',()=>{
  const {g,a,owner,insert,pass,cast}=setup([57,63])
  const rat=insert(card(65)),borrowed=insert(card(67))
  a.hurt(borrowed,2)
  pass()
  cast(1,borrowed)
  g.random=()=>0
  cast(2,rat)
  assert.deepEqual(g.graveyard.map(x=>[x.card.releaseId,x.owner]),[['VB2-065',owner],['VB2-067',owner]])
  assert.equal(a.room(1),7)
  pass()
  assert.deepEqual([a.row(0),a.row(1)],[[],[]])
})

test('093 · permanent recapture cancels the outstanding loan before return to hand',()=>{
  const {g,a,hand,insert,pass,cast}=setup([57,63,39])
  const source=insert(card(93)),borrowed=insert(card(76))
  g.states.grant(source,{copiedAttack:3})
  pass()
  cast(1,borrowed)
  cast(2,source)
  assert.deepEqual(a.row(1),[borrowed])
  assert.equal(a.room(1),6)
  cast(3,borrowed)
  assert.equal(hand.cards.at(-1).card.releaseId,'VB2-076')
  assert.equal(a.room(1),7)
})

for(const phone of [false,true])test('057 + 039 · moving a left neighbor to hand preserves both loans and adjacency · '+(phone?'phone':'desktop'),()=>{
  const {a,insert,pass,cast}=setup([57,57,39],phone)
  const [left,one,middle,two,right]=Array.from({length:5},()=>insert(card(76)))
  pass()
  cast(1,two)
  cast(2,one)
  assert.ok(!a.canTarget(one)&&!a.canTarget(two))
  cast(3,left)
  assert.deepEqual(a.row(1),[middle,right])
  pass()
  assert.deepEqual(a.row(0),[one,middle,two,right])
  assert.equal(a.room(0),3)
})

test('057 · a token placed to the left stays beside its source on return',()=>{
  const {a,insert,pass,cast}=setup([57])
  const [left,loan,right]=Array.from({length:3},()=>insert(card(76)))
  pass()
  cast(1,loan)
  const token=a.spawnAfter(left,card(67))
  assert.ok(token!==undefined)
  pass()
  assert.deepEqual(a.row(0),[left,token,loan,right])
})

test('093 · recapture consumes its own reserved slot beside a pending rebirth',()=>{
  const {a,g,insert,pass,cast}=setup([57,63])
  const source=insert(card(93)),loan=insert(card(76))
  for(let i=0;i<5;i++)insert(card(67))
  g.states.grant(source,{copiedAttack:3,rebirth:true})
  pass()
  cast(1,loan)
  assert.equal(a.room(1),0)
  cast(2,source)
  assert.equal(a.shown[source],1)
  assert.deepEqual(a.row(0),[])
  assert.equal(a.row(1).length,7)
  assert.equal(a.room(1),0)
  pass()
  assert.equal(a.row(0).filter(id=>id===loan).length,1)
})
