import test from 'node:test'
import assert from 'node:assert/strict'
import {Hand} from '../src/domain/cards.ts'
import {DrawFlights,drawFrame} from '../src/animation/drawFlights.ts'
import {deckPoint} from '../src/arena/heroHud.ts'
import {board,read} from '../src/arena/layout.ts'
import {wardKind} from '../src/scene/creature/ward.ts'

test('draws survive relayout, stagger duplicates, catch exchange and ignore old cards',()=>{
  const f=new DrawFlights(),h=new Hand(),card={}
  h.add(card)
  f.layout(h.cards,false)
  assert.equal(f.active,false)
  h.add(card);h.add(card)
  f.layout(h.cards,true)
  const [first,a,b]=h.cards
  assert.equal(f.age(first),undefined)
  assert.equal(f.age(a),0)
  assert.ok(f.age(b)<0)
  f.advance(120)
  f.layout(h.cards,true)
  assert.equal(f.age(a),120)
  h.replace(first.id,card)
  f.layout(h.cards,true)
  assert.equal(f.age(h.cards[0]),0)
  f.advance(2000)
  f.layout(h.cards,true)
  assert.equal(f.active,false)
  const other=new Hand()
  other.add(card)
  f.layout(other.cards,true)
  assert.equal(f.age(other.cards[0]),0)
  f.layout(h.cards,true)
  assert.equal(f.active,false)
})
for(const [w,h] of [[390,844],[1366,768]])test('flight from real deck to hand '+w,()=>{
  const b=board(w,h,read(null,w<h?'phone':'desktop')),deck=deckPoint(b,b.sides.find(s=>!s.top))
  const slot=b.cards[0],start=drawFrame(deck,slot,0),mid=drawFrame(deck,slot,330)
  assert.equal(start.x,deck.x)
  assert.equal(start.y,deck.y)
  assert.ok(mid.y<deck.y&&mid.width>slot.width)
  assert.equal(drawFrame(deck,slot,900),undefined)
  assert.equal(drawFrame(deck,slot,-60).alpha,0)
})
test('spell ward coexists with other states and distinguishes temporary protection',()=>{
  assert.equal(wardKind({divine:true,barrier:true,freeze:true}),undefined)
  assert.equal(wardKind({ward:true,divine:true,freeze:true}),'all')
  assert.equal(wardKind({enemyWardOwners:[0]}),'enemy')
  assert.equal(wardKind({enemyWardOwners:[]} ),undefined)
})
