import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {eligible} from '../src/arena/targets.ts'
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
const levels=(g,id)=>g.states.get(id).burn??0

test('029 · direct damage resolves before burn and levels add',()=>{
 const g=game(29),to=g.arena.enemyHero,hp=g.arena.shown[to]
 g.states.grant(to,{burn:2})
 assert.ok(g.cast(1,to))
 assert.equal(levels(g,to),2)
 g.advance(5000)
 assert.equal(g.arena.shown[to],hp-2)
 assert.equal(levels(g,to),3)
 assert.equal(g.deck[0].school,'fire')
})

test('031 · adjacency uses the selected row, never wraps or crosses a hero',()=>{
 for(const i of [0,1,3]){
  const g=game(31),row=g.arena.row(1),to=row[i]??g.arena.enemyHero
  assert.ok(g.cast(1,to))
  assert.equal(levels(g,to),2)
  assert.deepEqual(row.map(id=>levels(g,id)),[[2,1,0],[1,2,1],null,[0,0,0]][i])
  assert.ok(g.arena.row(0).every(id=>!levels(g,id)))
 }
})

test('032 and 033 · burning is required, removed levels determine damage',()=>{
 const g=game(33),to=g.arena.enemyHero,hp=g.arena.shown[to]
 const recipe=edit(32).recipe
 assert.ok(!eligible(g,to,recipe))
 assert.ok(!g.cast(1,to))
 assert.equal(g.hand.mana,6)
 g.states.grant(to,{burn:3})
 assert.ok(eligible(g,to,recipe))
 assert.ok(g.cast(1,to))
 assert.equal(levels(g,to),0)
 g.advance(5000)
 assert.equal(g.arena.shown[to],hp-6)
})

test('034 · only surviving enemies burn, no spell bonus on level count',()=>{
 const g=game(34),row=g.arena.row(1)
 g.states.grant(g.arena.row(0)[0],{spellPower:1})
 g.arena.hurt(row[2],g.arena.shown[row[2]]-1)
 const hp=g.arena.shown[row[0]]
 assert.ok(g.cast(1))
 g.advance(5000)
 assert.equal(g.arena.shown[row[0]],hp-3)
 assert.deepEqual(row.map(id=>levels(g,id)),[1,1,0])
 assert.equal(levels(g,g.arena.enemyHero),0)
 assert.ok(g.arena.row(0).every(id=>!levels(g,id)))
})

test('burn · 3, 2, 1 on owner turns only, across real board flips',()=>{
 const g=game(29),deck=Array(15).fill(g.deck[0])
 g.startDuel(deck,deck)
 const h=g.arena.enemyHero
 g.states.grant(h,{burn:3})
 for(const [hp,n] of [[27,2],[27,2],[25,1],[25,1],[24,0],[24,0],[24,0]]){
  assert.ok(g.turn())
  assert.equal(g.arena.shown[h],hp)
  assert.equal(levels(g,h),n)
 }
})

test('burn · shield absorbs a tick, armor absorbs damage, silence and reset clear levels',()=>{
 const g=game(31),[a,b,c]=g.arena.row(1),before=g.arena.shown.slice()
 g.states.grant(a,{burn:3,divine:true})
 g.states.grant(b,{burn:3,armor:2})
 g.states.grant(c,{burn:3})
 g.states.silence(c)
 assert.ok(g.turn())
 assert.equal(g.arena.shown[a],before[a])
 assert.equal(levels(g,a),2)
 assert.ok(!g.states.get(a).divine)
 assert.equal(g.arena.shown[b],before[b]-1)
 assert.equal(levels(g,c),0)
 g.reset()
 assert.equal(levels(g,a),0)
})

test('burn · lethal tick uses normal deathrattle resolution',()=>{
 const g=game(31),to=g.arena.row(1)[0],hero=g.arena.ownHero
 g.states.grant(to,{burn:10,rattle:3})
 assert.ok(g.turn())
 assert.ok(g.aftermath)
 g.advance(5000)
 assert.equal(g.states.get(hero).armor,1)
 assert.equal(levels(g,to),0)
})

test('scope validation rejects invalid, unbound or irrelevant recipients',()=>{
 for(const step of [{op:'burn'},{op:'damage',scope:'neighbors'},{op:'armor',scope:'enemies'},{op:'burn',scope:'other'}]){
  const r=edit(34).recipe
  r.effects[0].steps[0].steps=[{...step,amount:1}]
  assert.ok(!validRecipe(r))
 }
})

test('partial removal feeds actual total to the next step and respects caps',()=>{
 const g=game(33,s=>s.steps[0].amount=2),to=g.arena.enemyHero
 const hp=g.arena.shown[to]
 g.states.grant(to,{burn:5})
 assert.ok(g.cast(1,to))
 g.advance(5000)
 assert.equal(levels(g,to),3)
 assert.equal(g.arena.shown[to],hp-4)
})

test('barrier prevents application and hero burn can close a match',()=>{
 const g=game(31),to=g.arena.enemyHero
 g.states.grant(to,{barrier:true})
 assert.ok(g.cast(1,to))
 assert.equal(levels(g,to),0)
 g.states.grant(to,{burn:g.arena.shown[to]})
 assert.ok(g.turn())
 assert.ok(g.arena.closed)
 assert.ok(!g.turn())
})
