import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {spellTarget} from '../src/arena/targets.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'

const id='VB-12345678'
function edit(n){return structuredClone(prototypeFor(cards[n-1]))}
function game(n,modify=()=>{},ally=2,enemy=3){
 const e=edit(n)
 modify(e.recipe.effects[0].steps[0])
 const c=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
 const g=new Match([c,c,c])
 g.reset(ally,1,enemy)
 g.layout(390,844,read(null,'phone'))
 return g
}
const formula=from=>({from,factor:1})

test('009 · the board comparison is strict and the whole sequence spends mana once',()=>{
 for(const count of [1,2,3]){
  const g=game(9,undefined,2,count)
  assert.ok(!g.cast(1,g.arena.enemyHero))
  assert.ok(g.cast(1))
  assert.equal(g.states.get(g.arena.ownHero).armor,count>2?10:8)
  assert.equal(g.hand.mana,5)
  assert.ok(!g.casting)
 }
})

test('010 · no partial cost on rejection, actual expenditure, contact then draw, no duplicate',()=>{
 for(const armor of [0,2,7]){
  const g=game(10),a=g.arena,h=a.ownHero,to=a.row(1)[1]
  g.states.grant(h,{armor})
  g.states.grant(to,{ward:true})
  assert.ok(!g.cast(1,to))
  assert.ok(!g.cast(1,a.enemyHero))
  assert.equal(g.states.get(h).armor,armor)
  assert.equal(g.hand.mana,6)
  g.states.grant(to,{ward:false})
  assert.ok(g.cast(1,to))
  assert.equal(g.hand.mana,4)
  assert.equal(g.states.get(h).armor,Math.max(0,armor-5))
  if(armor){
   assert.equal(g.hand.cards.length,0)
   assert.ok(!g.turn())
   assert.equal(a.shown[to],6)
  }
  g.advance(5000)
  assert.equal(a.shown[to],6-Math.min(5,armor))
  assert.equal(g.hand.cards.length,1)
  g.advance(5000)
  assert.equal(g.hand.cards.length,1)
 }
})

test('045 · full health checked after healing, no overheal and no draw on partial recovery',()=>{
 for(const lost of [0,2,4,5]){
  const g=game(45),a=g.arena,to=a.row(1)[1]
  if(lost)a.hurt(to,lost)
  assert.ok(g.cast(1,to))
  assert.equal(a.shown[to],Math.min(6,10-lost))
  assert.equal(g.hand.cards.length,lost<=4?1:0)
 }
})

test('049 and 051 · distinguish base HP from current maximum, update health, silence removes growth',()=>{
 for(const n of [49,51]){
  const g=game(n),a=g.arena,to=a.row(0)[0]
  g.states.grant(to,{growth:2})
  a.hurt(to,3)
  assert.ok(g.cast(1,to))
  assert.equal(a.maxHealth(to),n===49?10:12)
  assert.equal(a.shown[to],n===49?7:12)
  g.states.silence(to)
  assert.equal(a.maxHealth(to),4)
  assert.equal(a.shown[to],4)
 }
})

test('064 · simultaneous contact, only surviving allies recover before death queue',()=>{
 const g=game(64,undefined,3,3),a=g.arena
 const allies=a.row(0),enemies=a.row(1)
 g.states.grant(allies[2],{rattle:{kind:'hero',step:{action:'armor',amount:2,target:'ownHero'}}})
 assert.ok(g.cast(1))
 g.advance(100)
 assert.deepEqual(allies.map(id=>a.shown[id]),[4,6,2])
 for(let i=0;i<60;i++)g.advance(100)
 assert.deepEqual(allies.map(id=>a.shown[id]),[4,6,0])
 assert.deepEqual(enemies.map(id=>a.shown[id]),[1,3,0])
 assert.equal(g.states.get(a.ownHero).armor,6)
})

test('formula · actual healing, multiplier, cap and skipped result',()=>{
 for(const lost of [0,1,3]){
  const g=game(45,s=>s.steps[1]={op:'armor',amount:{from:'previous',factor:2,cap:3},when:'positive'})
  const to=g.arena.row(0)[0]
  g.arena.hurt(to,lost)
  assert.ok(g.cast(1,to))
  assert.equal(g.states.get(g.arena.ownHero).armor,4+Math.min(lost*2,3))
 }
})

test('multiple damage steps respect shields and actual HP lost, stable under frame partition',()=>{
 for(const dt of [40,6000])for(const shield of [false,true]){
  const g=game(10,s=>s.steps=[{op:'damage',amount:2},{op:'damage',amount:formula('previous')},{op:'armor',amount:formula('previous')}])
  const to=g.arena.row(1)[1]
  if(shield)g.states.grant(to,{divine:true})
  assert.ok(g.cast(1,to))
  for(let i=0;i<6000;i+=dt)g.advance(dt)
  assert.equal(g.arena.shown[to],shield?6:2)
  assert.equal(g.states.get(g.arena.ownHero).armor,shield?4:6)
  assert.ok(!g.casting)
 }
})

test('reset cancels pending continuation and independently restored cards are playable',()=>{
 const g=game(10)
 assert.ok(g.cast(1,g.arena.row(1)[1]))
 g.reset(2,1,3)
 g.advance(5000)
 assert.equal(g.hand.cards.length,1)
 assert.equal(g.states.get(g.arena.ownHero).armor,4)
 assert.equal(spellTarget('spark',edit(45).recipe),'character')
})

test('invalid operations, missing context, extra fields and unbounded lists are refused',()=>{
 for(const steps of [[],Array(9).fill({op:'armor',amount:1}),...[
  {op:'unknown',amount:1},{op:'draw',amount:formula('armor')},{op:'heal',amount:1},
  {op:'armor',amount:formula('previous')},{op:'armor',amount:formula('hp')},
  {op:'armor',amount:2,when:'full'},{op:'armor',amount:2,when:'positive'},
  {op:'armor',amount:{from:'armor',factor:0}},{op:'armor',amount:2,code:'noop'}
 ].map(s=>[s])]){
  const e=edit(9)
  e.recipe.effects[0].steps[0].steps=steps
  assert.ok(!validRecipe(e.recipe))
 }
})
