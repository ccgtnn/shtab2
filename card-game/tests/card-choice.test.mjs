import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {supported} from '../src/domain/effects/runtime.ts'
import {cardText} from '../src/arena/inspect.ts'
import {newCopy} from '../src/domain/effects/cardCopy.ts'
import {seedCopyTrial} from '../src/arena/cardCopy.ts'

function card(n,step){
 const e=structuredClone(prototypeFor(cards[n-1])),id='VB-'+String(n).padStart(8,'0')
 if(step)e.recipe.effects[0].steps=[step]
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
function game(c,rest=[]){
 const g=new Match([c,...rest])
 g.random=()=>.999
 g.reset(1,1,1)
 g.hand.setMana(10)
 return g
}
function enter(g){
 const layout=()=>g.layout(390,844,read(null,'phone'))
 const b=layout(),p=g.field.expanded()[0]
 g.motion.place(g.hand.cards,b.hand,b.cards)
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 layout()
 g.play.advance(5000)
 g.advance(1)
 return g.decisions.pending
}
const choose={action:'chooseCard',target:'free',mode:'copy',optional:false,copy:{...newCopy(),amount:10,fixed:0}}
test('060 · choose one of ten original slots, lock the board and confirm once',()=>{
 const c=card(60),g=game(c)
 for(let i=0;i<10;i++)g.opposingHand.add(card(i===8?84:4))
 const before=g.opposingHand.cards.slice()
 g.hand.add(card(6))
 const q=enter(g)
 assert.equal(q.cards.length,10)
 assert.equal(q.cards[8],before[8].card)
 assert.equal(g.hand.mana,2)
 assert.ok(g.locked&&!g.turn()&&!g.cast(2)&&!g.attack(0,g.arena.enemyHero))
 assert.ok(!g.decisions.answer(q,null)&&!g.decisions.answer(q,10)&&!g.decisions.answer(q,.5))
 assert.ok(g.decisions.answer(q,8))
 assert.ok(!g.decisions.pending&&!g.decisions.answer(q,8))
 const received=g.hand.cards.at(-1).card
 assert.deepEqual(received,before[8].card)
 assert.notEqual(received,before[8].card)
 assert.equal(g.hand.cost(received),0)
 assert.deepEqual(g.opposingHand.cards,before)
 assert.ok(!g.log.join(' ').includes(received.name))
 assert.match(cardText(c),/рук.*противника.*0 ед. маны/i)
})
test('066 · top card can stay or move to bottom without drawing',()=>{
 for(const index of [null,0]){
  const g=game(card(66),[card(4),card(6),card(84)])
  const before=g.deckFor(true),q=enter(g)
  assert.deepEqual(q.cards,[before[0]])
  assert.ok(g.decisions.answer(q,index))
  assert.deepEqual(g.deckFor(true),index===null?before:[...before.slice(1),before[0]])
  assert.equal(g.hand.cards.length,0)
 }
})
test('070 · optional swap preserves all other slots and clears hand-only price',()=>{
 for(const index of [null,1]){
  const g=game(card(70),[card(84),card(6),card(4)])
  g.hand.add(card(6))
  g.hand.add(card(80),-2)
  const before=g.deckFor(true),hand=g.hand.cards.slice(1)
  let rolls=0
  g.random=()=>{rolls++;return .5}
  const q=enter(g)
  assert.equal(rolls,0)
  assert.ok(g.decisions.answer(q,index))
  assert.equal(rolls,index===null?0:1)
  assert.equal(g.hand.cards[0],hand[0])
  assert.deepEqual(g.hand.cards[1].card,index===null?hand[1].card:before[1])
  assert.deepEqual(g.deckFor(true),index===null?before:[before[0],hand[1].card,before[2]])
  assert.equal(g.hand.cards.length,2)
 }
})
test('empty pools skip battlecries, an unavailable spell cannot be spent',()=>{
 for(const n of [60,66,70])assert.equal(enter(game(card(n))),undefined)
 const g=game(card(6,choose))
 assert.ok(!g.cast(1))
 assert.equal(g.hand.mana,10)
})
test('optional spell offers a stable sample once, waits for the decision before spell reactions',()=>{
 const step={...choose,optional:true,copy:{...newCopy(),amount:2,kind:'creature',copies:2,delta:-1}}
 const g=game(card(6,step))
 for(const n of [4,6,84,80])g.opposingHand.add(card(n))
 let rolls=0
 g.random=()=>{rolls++;return 0}
 assert.equal(g.reason(1),'')
 assert.equal(rolls,0)
 const signals=[]
 g.reactions.emit=(_g,event)=>signals.push(event)
 assert.ok(g.cast(1))
 const q=g.decisions.pending
 assert.equal(q.cards.length,2)
 assert.equal(rolls,2)
 g.advance(8000)
 assert.equal(g.decisions.pending,q)
 assert.deepEqual(signals,[])
 assert.ok(g.decisions.answer(q,1))
 assert.deepEqual(signals,['spellCast','cardPlayed'])
 assert.equal(g.hand.cards.length,2)
 assert.equal(g.hand.cost(g.hand.cards[0].card),4)
 assert.equal(g.played.length,1)
})
test('trial supplies hidden examples, reset invalidates stale dialogs',()=>{
 const c=card(60),g=game(c,[card(4),card(6)])
 seedCopyTrial(g,c)
 const q=enter(g)
 assert.equal(q.cards.length,2)
 g.reset()
 assert.ok(!g.decisions.pending&&!g.decisions.answer(q,0))
})
test('reject invalid choices, non-final and unattended decisions',()=>{
 const c=card(4),r=structuredClone(c.recipe)
 for(const patch of [{mode:'bad'},{mode:'exchange'},{copy:{...newCopy(),action:'other'}},{optional:1},{target:'chosenUnit'},{extra:1}]){
  r.effects[0].steps=[{...choose,...patch}]
  assert.ok(!validRecipe(r),JSON.stringify(patch))
 }
 r.effects[0].steps=[choose,{action:'armor',target:'ownHero',amount:1}]
 assert.ok(!supported(c,r))
 r.effects=[{when:'death',steps:[choose]}]
 assert.ok(!validRecipe(r))
})
test('declining a spell spends it and releases its reaction exactly once',()=>{
 const g=game(card(6,{...choose,optional:true}))
 g.opposingHand.add(card(4))
 const events=[]
 g.reactions.emit=(_g,event)=>events.push(event)
 assert.ok(g.cast(1))
 const q=g.decisions.pending
 assert.ok(g.decisions.answer(q,null))
 assert.ok(!g.decisions.answer(q,0))
 assert.equal(g.hand.cards.length,0)
 assert.equal(g.hand.mana,7)
 assert.deepEqual(events,['spellCast','cardPlayed'])
})
