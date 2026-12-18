import {Aftermath} from '../src/arena/aftermath.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {cardText} from '../src/arena/inspect.ts'

const edit=n=>structuredClone(prototypeFor(cards[n-1]))
function card(n,change=()=>{}){
 const e=edit(n),id='VB-12345678'
 change(e.recipe.effects[0])
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
function game(c,count=1){
 const g=new Match([c])
 g.reset(count,1,2)
 g.layout(390,844,read(null,'phone'))
 return g
}
function enter(g){
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 const p=g.field.expanded()[0]
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 g.layout(390,844,read(null,'phone'))
 g.play.advance(5000)
 g.advance(1)
}
test('004 · source claims its place first, new pirate has rush',()=>{
 const g=game(card(4)),a=g.arena
 enter(g)
 const [source,token]=a.row(0)
 assert.equal(a.card(source).attack,2)
 assert.equal(a.card(token).health,1)
 assert.ok(g.states.get(token).rush)
 assert.ok(g.justSummoned.has(token))
 assert.equal(g.hand.mana,4)
 assert.ok(g.needsLayout)
})
test('006 · pays once, limited by vacancies, full board refuses spell',()=>{
 for(const count of [0,5,7]){
  const g=game(card(6),count),a=g.arena
  assert.equal(g.cast(1),count<7)
  assert.equal(a.row(0).length,Math.min(count+3,7))
  assert.equal(g.hand.mana,count===7?6:3)
  for(const id of a.row(0).slice(count))assert.ok(g.attacks.unitsOnly(id,g.states.get(id)))
 }
})
test('008 · hero threshold is inclusive, ignores armor and grants charge only on creation',()=>{
 for(const hp of [12,13]){
  const g=game(card(8)),a=g.arena
  g.states.grant(a.enemyHero,{armor:5})
  a.hurtHero(a.enemyHero,24-hp)
  enter(g)
  assert.equal(a.row(0).length,4)
  a.hurtHero(a.enemyHero,1)
  for(const id of a.row(0).slice(1,3)){
   assert.equal(a.power(id),2)
   assert.equal(!!g.states.get(id).charge,hp===12)
   assert.equal(g.attacks.tired(id,g.states.get(id)),hp===13)
  }
 }
})
test('088 · end of owner turn only, silence stops production',()=>{
 const g=game(card(88)),a=g.arena
 enter(g)
 assert.ok(g.turn())
 const [source,robot]=a.row(0)
 assert.deepEqual([a.power(robot),a.shown[robot]],[2,2])
 g.layout(390,844,read(null,'phone'))
 g.field.advance(2000)
 assert.ok(g.turn())
 g.states.silence(source)
 assert.ok(g.turn())
 assert.equal(a.row(0).length,3)
})
test('copy chosen original to board and hand, independent stats and no repeated entry',()=>{
 for(const zone of ['board','hand']){
  const c=card(6,e=>e.steps=[{action:'create',target:'chosenUnit',zone,amount:2,stats:{attack:4,health:4}}])
  const g=game(c),a=g.arena,original=card(4),id=a.insert(original,0)
  g.states.grant(id,{burn:3,attackBonus:2})
  a.hurt(id,1)
  assert.ok(!g.cast(1,a.enemyHero))
  assert.ok(g.cast(1,id))
  const copies=zone==='board'?a.row(0).slice(2).map(i=>a.card(i)):g.hand.cards.map(x=>x.card)
  assert.equal(copies.length,2)
  assert.notEqual(copies[0],copies[1])
  assert.equal(copies[0].name,original.name)
  assert.equal(copies[0].health,4)
  assert.equal(original.health,2)
  assert.equal(a.row(0).length,zone==='hand'?2:4)
  assert.match(cardText(c),/4\/4/)
 }
})
test('reject illegal token counts, keywords and malformed templates',()=>{
 for(const patch of [{amount:8},{amount:0},{zone:'deck'},{target:'chosenUnit'},{token:{name:'x'}}]){
  const r=edit(6).recipe
  Object.assign(r.effects[0].steps[0],patch)
  assert.ok(!validRecipe(r))
 }
})
test('battlecry copies a legal enemy only after selection',()=>{
 const g=game(card(4,e=>e.steps=[{action:'create',target:'chosenUnit',zone:'board',amount:1,filter:{side:'enemy',health:'any'}}]))
 const a=g.arena
 enter(g)
 assert.ok(!g.chooseCry(a.row(0)[0]))
 const id=a.row(1)[0]
 assert.ok(g.chooseCry(id))
 assert.equal(a.row(0).length,3)
 assert.equal(a.card(a.row(0)[1]).health,a.baseHP[id])
})
test('death frees a single slot, token preserves all printed traits',()=>{
 const g=game(card(4,e=>{
  e.when='death'
  e.steps[0].amount=2
  e.steps[0].token.keywords=['taunt','divine']
 }),6),a=g.arena
 enter(g)
 const rows=[a.row(0),a.row(1)]
 a.hurt(rows[0][0],99)
 const aftermath=new Aftermath(g,rows)
 aftermath.advance(g,2000)
 assert.equal(aftermath.tokens.size,1)
 const state=g.states.get([...aftermath.tokens.keys()][0])
 assert.ok(state.taunt&&state.divine)
})
test('hand creation uses the slot just freed by casting, never exceeds ten',()=>{
 const g=game(card(6,e=>e.steps[0].zone='hand'))
 for(let i=1;i<10;i++)g.hand.add(card(4))
 assert.ok(g.cast(1))
 assert.equal(g.hand.cards.length,10)
 assert.equal(g.hand.cards.at(-1).card.token,true)
})
test('consecutive blocks preserve creation order at death and turn end',()=>{
 for(const when of ['death','turnEnd']){
  const e=edit(4)
  const first=e.recipe.effects[0]
  first.when=when
  const next=structuredClone(first)
  next.steps[0].token.name='Второй'
  e.recipe.effects.push(next)
  const g=game(editedCard('VB-12345678',readEdits(JSON.stringify({version:2,cards:{'VB-12345678':e}}))))
  const a=g.arena
  enter(g)
  if(when==='death'){
   const rows=[a.row(0),a.row(1)]
   a.hurt(rows[0][0],99)
   new Aftermath(g,rows).advance(g,2000)
  }else assert.ok(g.turn())
  assert.deepEqual(a.row(0).filter(i=>a.card(i)?.token).map(i=>a.card(i).name),[first.steps[0].token.name,'Второй'])
 }
})
