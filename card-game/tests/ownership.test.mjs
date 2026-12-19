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
