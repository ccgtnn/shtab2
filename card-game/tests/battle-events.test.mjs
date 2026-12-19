import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {cardText} from '../src/arena/inspect.ts'

function card(n,change=()=>{}){
 const id='VB-12345678',edit=structuredClone(prototypeFor(cards[n-1]))
 change(edit.recipe.effects[0],edit.recipe)
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:edit}})))
}
function insert(g,c){
 const id=g.arena.insert(c,0,true)
 assert.ok(id!==undefined)
 if(c.abilities)g.states.grant(id,c.abilities)
 return id
}
const armor=(g,hero=g.arena.ownHero)=>g.states.get(hero).armor??0
function layout(g){return g.layout(390,844,read(null,'phone'))}

test('015 and 016 · ownership follows the hero across board reversal, lasting benefits outlive the source',()=>{
 const g=new Match([]),a=g.arena
 const deck=Array(14).fill(card(41))
 g.startDuel(deck,deck)
 const owner=a.ownHero,rival=a.enemyHero
 const wall=insert(g,card(15)),mammoth=insert(g,card(16))
 assert.ok(g.turn())
 assert.equal(armor(g,owner),3)
 assert.equal(armor(g,rival),0)
 g.states.silence(mammoth)
 a.destroy(mammoth)
 g.states.silence(wall)
 assert.ok(g.turn())
 assert.equal(armor(g,owner),5)
 assert.ok(g.turn()&&g.turn())
 assert.equal(armor(g,owner),7)
 assert.equal(armor(g,rival),0)
 g.reset()
 g.turn();g.turn()
 assert.equal(armor(g),4)
})

test('023 · first successful enemy freeze each turn, including freezes before deployment',()=>{
 const g=new Match([]),a=g.arena
 const [one,two,three]=a.row(1)
 g.states.freeze(one)
 insert(g,card(23))
 g.states.freeze(two)
 assert.equal(armor(g),4)
 g.turn();g.turn()
 g.states.freeze(a.row(0)[1])
 g.states.grant(three,{barrier:true})
 assert.ok(!g.states.freeze(three))
 assert.ok(g.states.freeze(one)&&g.states.freeze(two))
 assert.equal(armor(g),6)
})

test('023 · actual ice contact, not aim or launch, triggers the reaction',()=>{
 const g=new Match([card(21)]),a=g.arena
 insert(g,card(23))
 layout(g)
 assert.ok(g.cast(1,a.row(1)[0]))
 assert.equal(armor(g),4)
 g.advance(1000)
 assert.equal(armor(g),6)
})

test('030 · only paid spells of matching school increase attack, turn and board durations differ',()=>{
 const g=new Match([card(41),card(42)]),a=g.arena
 const lasting=insert(g,card(30)),temporary=insert(g,card(30,e=>e.steps[0].duration='turn'))
 layout(g)
 g.hand.setMana(10)
 assert.ok(!g.cast(2,-1))
 assert.ok(g.cast(1,a.enemyHero))
 g.advance(3000)
 assert.equal(a.power(lasting),2)
 assert.ok(g.cast(2,a.enemyHero))
 g.advance(3000)
 assert.equal(a.power(lasting),3)
 assert.equal(a.power(temporary),3)
 assert.ok(g.turn())
 assert.equal(a.power(lasting),3)
 assert.equal(a.power(temporary),2)
 g.states.silence(lasting)
 assert.equal(a.power(lasting),2)
})

test('048 and 050 · largest missing HP, no overheal event, no self-trigger, no repeated growth',()=>{
 const g=new Match([]),a=g.arena
 const source=insert(g,card(50))
 insert(g,card(48))
 const [x,y]=a.row(0).slice(2)
 a.hurt(x,1)
 a.hurt(y,2)
 assert.ok(g.turn())
 assert.equal(a.shown[x],3)
 assert.equal(a.shown[y],6)
 assert.equal(a.maxHealth(source),8)
 a.heal(y,1)
 a.hurt(source,1)
 a.heal(source,1)
 assert.equal(a.maxHealth(source),8)
 g.states.silence(source)
 assert.equal(a.maxHealth(source),6)
})

test('two copies and two blocks have independent per-turn and match counters',()=>{
 const g=new Match([]),a=g.arena
 const c=card(23,(e,r)=>{
  delete e.first
  e.limit=2;e.perTurn=1
  r.effects.push({...structuredClone(e),limit:1})
 })
 insert(g,c)
 const second=insert(g,c)
 for(let i=0;i<3;i++){
  g.states.freeze(a.row(1)[0])
  g.states.freeze(a.row(1)[1])
  assert.equal(armor(g),i?14:12)
  if(!i)g.states.silence(second)
  g.turn();g.turn()
 }
})

test('a simultaneous volley triggers once per fallen unit on the correct side, excludes dead listeners',()=>{
 const g=new Match([card(64)]),a=g.arena
 g.reset(3,1,3)
 const c=card(15,(e,r)=>{
  e.when='allyDeath'
  r.effects.push({when:'enemyDeath',steps:[{action:'armor',target:'ownHero',amount:2}]})
 })
 insert(g,c)
 const doomed=insert(g,c)
 a.hurt(doomed,8)
 layout(g)
 assert.ok(g.cast(1))
 for(let i=0;i<50;i++)g.advance(100)
 assert.equal(armor(g),4+2*3+2)
})

test('event schema rejects unsupported timing, scope and modifiers',()=>{
 for(const patch of [{school:'fire'},{limit:0},{limit:100},{first:true},{duration:'forever'},
  {perTurn:1.5},{when:'death',limit:2},{when:'unknown'},{when:'allyFull',steps:[{action:'mend',target:'mostWounded',amount:1}]}])
  assert.throws(()=>card(15,e=>Object.assign(e,patch)))
 assert.throws(()=>card(48,e=>e.duration='match'))
 assert.throws(()=>card(30,e=>e.school='__proto__'))
 assert.throws(()=>card(23,e=>e.perTurn=1))
 assert.match(cardText(card(16)),/До конца партии/)
 assert.match(cardText(card(30)),/Огонь/)
})

import {arenaDeck,trialSupport} from '../src/arena/catalog.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
test('Trial helpers match the event and leave the ordinary deck intact',()=>{
 const deck=arenaDeck(discoveryCatalog({})),size=deck.length
 assert.equal(trialSupport(deck,card(23)).hand[0].school,'ice')
 const heal=trialSupport(deck,card(50))
 assert.ok(heal.wound&&trialSupport(deck,card(48)).wound)
 assert.ok(heal.hand[0].recipe.effects[0].steps[0].steps.some(s=>s.op==='heal'))
 const fire=trialSupport(deck,card(30)).hand[0]
 assert.equal(fire.school,'fire')
 assert.ok(deck.includes(fire))
 assert.equal(deck.length,size)
})
