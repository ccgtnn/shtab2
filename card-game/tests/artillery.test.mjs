import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {read} from '../src/arena/layout.ts'
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function setup(n,ally=2,enemy=4){
 const g=new Match([card(n)])
 g.reset(ally,1,enemy)
 g.hand.setMana(10)
 g.layout(390,844,read(null,'phone'))
 return g
}
function advance(g){for(let i=0;i<10;i++)g.advance(800)}
test('044 · simultaneous splash stays on the original neighbors after lethal center hit',()=>{
 const g=setup(44),a=g.arena,[l,m,r,far]=a.row(1)
 g.states.grant(l,{ward:true,cloak:true})
 g.states.grant(r,{divine:true})
 assert.ok(g.cast(1,m))
 assert.equal(a.tracks.length,3)
 const t=a.tracks[0].times.contact
 g.advance(t-1)
 assert.equal(a.shown[m],6)
 g.advance(1)
 assert.deepEqual([l,m,r,far].map(id=>a.shown[id]),[2,0,2,5])
 assert.equal(g.states.get(r).divine,false)
 advance(g)
 assert.equal(g.graveyard.length,1)
})
test('044 · edges, single unit, seventh slot and hero use row order with no wrapping',()=>{
 for(const [size,index,contacts] of [[7,0,2],[7,6,2],[7,3,3],[1,0,1],[0,-1,1]]){
  const g=setup(44,1,size),a=g.arena,row=a.row(1),to=row[index]??a.enemyHero
  g.states.grant(a.row(0)[0],{spellPower:1})
  assert.ok(g.cast(1,to))
  assert.equal(a.tracks.length,contacts)
  assert.deepEqual(a.tracks.map(h=>h.to),[to,...row.filter((_,i)=>Math.abs(i-index)===1)])
  assert.deepEqual(a.tracks.map(h=>h.pulse.damage),[10,...Array(contacts-1).fill(3)])
  advance(g)
  if(index===-1)assert.equal(a.shown[to],14)
 }
})
test('044 · invalid target does not pay or hit adjacent enemies',()=>{
 const g=setup(44),a=g.arena,[x,y]=a.row(1)
 g.states.grant(x,{ward:true})
 g.states.grant(y,{cloak:true})
 for(const to of [-1,x,y,a.ownHero,a.row(0)[0]])assert.equal(g.cast(1,to),false)
 assert.equal(g.hand.mana,10)
 assert.equal(a.tracks.length,0)
})
test('014 · first volley on both sides, real choice, single spend, surviving units only',()=>{
 for(const spend of [false,true]){
  const g=setup(14),a=g.arena,own=a.row(0),foe=a.row(1)
  g.states.grant(foe[0],{divine:true})
  g.states.grant(foe[3],{barrier:true})
  assert.equal(g.cast(1,foe[0]),false)
  assert.ok(g.cast(1))
  assert.equal(g.decisions.pending,undefined)
  advance(g)
  const q=g.decisions.pending
  assert.ok(q)
  assert.equal(g.turn(),false)
  assert.equal(a.shown[foe[2]],0)
  assert.equal(g.states.get(a.ownHero).armor,4)
  assert.equal(g.hand.mana,5)
  assert.ok(g.decisions.answer(q,spend?0:null))
  assert.equal(g.decisions.answer(q,0),false)
  advance(g)
  assert.equal(g.states.get(a.ownHero).armor,spend?0:4)
  assert.deepEqual([...own,...foe].map(id=>a.shown[id]),spend?[0,1,2,1,0,5]:[1,3,4,3,0,5])
  assert.equal(a.shown[a.enemyHero],24)
  assert.equal(g.graveyard.length,spend?2:1)
  assert.equal(g.played.length,1)
 }
})
test('014 · no partial payment or prompt for insufficient armor, empty rows or no survivors',()=>{
 for(const mode of ['poor','empty','dead']){
  const g=setup(14,0,mode==='empty'?0:1),a=g.arena
  if(mode==='poor')g.states.grant(a.ownHero,{armor:3})
  if(mode==='dead')a.hurt(a.row(1)[0],1)
  assert.equal(g.cast(1),mode!=='empty')
  advance(g)
  assert.equal(g.decisions.pending,undefined)
  assert.equal(g.states.get(a.ownHero).armor,mode==='poor'?3:4)
  assert.equal(g.hand.mana,mode==='empty'?10:5)
 }
})
test('014 and 044 · reject invalid amounts, events and mismatched keys',()=>{
 for(const n of [14,44]){
  const r=structuredClone(card(n).recipe),e=r.effects[0]
  e.when='enter'
  assert.equal(validRecipe(r),false)
  e.when='play'
  for(const field of n===14?['amount','armor','extra','adjacent']:['amount','adjacent','armor']){
   const copy=structuredClone(r)
   copy.effects[0].steps[0][field]=0
   assert.equal(validRecipe(copy),false)
  }
 }
})
test('014 · spell power is sampled per wave and stale decisions do nothing after reset',()=>{
 const g=setup(14),a=g.arena,[first,second]=a.row(0)
 g.states.grant(first,{spellPower:1})
 g.states.grant(a.ownHero,{armor:7})
 assert.ok(g.cast(1))
 advance(g)
 assert.equal(a.shown[first],0)
 assert.equal(a.shown[second],2)
 const q=g.decisions.pending
 assert.match(q.description,/ещё 2 урона/)
 assert.ok(g.decisions.answer(q,0))
 assert.equal(g.states.get(a.ownHero).armor,3)
 assert.equal(a.tracks[0].pulse.damage,2)
 advance(g)
 assert.equal(a.shown[second],0)
 const next=setup(14)
 assert.ok(next.cast(1))
 advance(next)
 const stale=next.decisions.pending
 next.reset(2,1,2)
 assert.equal(next.decisions.answer(stale,0),false)
 assert.equal(next.states.get(next.arena.ownHero).armor,4)
})
test('044 · hero has no adjacent units even with a full board, splash respects barriers and armor',()=>{
 const g=setup(44,2,7),a=g.arena
 assert.ok(g.cast(1,a.enemyHero))
 advance(g)
 assert.equal(a.shown[a.enemyHero],15)
 assert.deepEqual(a.row(1).map(i=>a.shown[i]),[4,6,2,5,3,7,1])
 const other=setup(44),[left,center,right]=other.arena.row(1)
 other.states.grant(left,{barrier:true})
 other.states.grant(right,{armor:1})
 assert.ok(other.cast(1,center))
 advance(other)
 assert.equal(other.arena.shown[left],4)
 assert.equal(other.arena.shown[right],1)
 assert.equal(other.states.get(right).armor,0)
})
