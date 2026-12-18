import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {originals} from '../src/release/library.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {spellCommand} from '../src/arena/recipe.ts'
import {catalog,trialSupport} from '../src/arena/catalog.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {belongs,deckFaction} from '../src/domain/effects/factionFilter.ts'

const id=n=>'VB-B2000'+String(n).padStart(3,'0')
const card=n=>editedCard(id(n),originals)
function setup(...hand){
 const g=new Match([card(54),card(58),card(3)])
 g.reset(0,0,3)
 g.hand.setMana(10)
 for(const c of hand)g.hand.add(c)
 layout(g)
 return g
}
function layout(g){
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 return b
}
function summon(g){
 const b=layout(g),p=g.field.expanded()[0]
 assert.ok(g.aim(g.hand.cards[0].id,p,true,b)&&g.drop(p,b))
 layout(g)
 g.play.advance(5000)
 g.advance(1)
 g.field.advance(1000)
}
test('037 checks previous spells before payment, resets each turn, never mutates the recipe',()=>{
 const c=card(37),g=setup(c,{...c},card(3)),a=g.arena
 const [to,other]=a.row(1)
 const damage=()=>spellCommand(g,c.recipe,to).amount
 assert.equal(g.cast(1,a.ownHero),false)
 assert.ok(g.equip(3))
 assert.equal(damage(),2)
 assert.ok(g.cast(1,to))
 g.advance(5000)
 assert.equal(a.shown[to],2)
 assert.equal(damage(),4)
 assert.ok(g.cast(2,other))
 g.advance(5000)
 assert.equal(a.shown[other],2)
 assert.ok(g.turn()&&g.turn())
 assert.equal(damage(),2)
 assert.match(c.description,/2.*4/)
})
test('054 reacts once to a played weapon, creature or spell, not a summon or neutral card',()=>{
 const g=setup(card(3),card(1),{...card(3),faction:'neutral'},card(37)),a=g.arena
 a.hurtHero(a.ownHero,12)
 const hp=()=>a.shown[a.ownHero]
 const listener=a.insert(card(54),0)
 a.insert(card(1),0)
 assert.equal(hp(),18)
 assert.ok(g.equip(1))
 assert.equal(hp(),20)
 summon(g)
 assert.equal(hp(),22)
 assert.ok(g.equip(3))
 assert.equal(hp(),22)
 assert.ok(g.cast(4,a.row(1)[0]))
 g.advance(5000)
 assert.equal(hp(),24)
 g.states.silence(listener)
 g.hand.add({...card(3),cost:0})
 assert.ok(g.equip(5))
 assert.equal(hp(),24)
})
test('058 first eligible play consumes discount for the whole turn, not previews or neutral cards',()=>{
 const w=card(12),g=setup(card(58),{...w,faction:'neutral'},w,{...w}),a=g.arena
 summon(g)
 const price=()=>g.hand.cost(w)
 assert.equal(price(),1)
 assert.equal(g.hand.cost(g.hand.cards[0].card),3)
 assert.ok(g.equip(2))
 assert.equal(price(),1)
 assert.equal(g.cast(3,0),false)
 assert.equal(price(),1)
 assert.ok(g.equip(3))
 assert.equal(g.hand.mana,2)
 assert.equal(price(),3)
 a.insert(card(58),0)
 assert.equal(price(),3)
 assert.ok(g.turn()&&g.turn())
 assert.equal(price(),0)
 for(const unit of a.row(0))g.states.silence(unit)
 assert.equal(price(),3)
})
test('058 and 054 trials supply foreign cards and 037 supplies another spell',()=>{
 for(const n of [37,54,58]){
  const deck=catalog(originals,id(n)),c=deck.at(-1)
  const support=trialSupport(deck,c,discoveryCatalog({}))
  const home=deckFaction(deck)
  if(n===37)assert.equal(support.hand[0].kind,'spell')
  else{
   assert.equal(home,c.faction)
   assert.ok(belongs(support.hand[0],'foreign',home))
  }
 }
})
test('reject unknown categories, unsupported combinations and invalid amounts on import',()=>{
 for(const [n,change] of [
  [37,r=>r.effects[0].steps[0].previous.amount=0],
  [37,r=>r.effects[0].steps[0].previous.filter='__proto__'],
  [37,r=>r.effects[0].steps[0].target='enemyUnits'],
  [54,r=>r.effects[0].when='turnStart'],
  [54,r=>r.effects[0].played='bogus'],
  [58,r=>r.firstPrice.delta=0],
  [58,r=>r.firstPrice.extra=true],
  [3,r=>r.firstPrice={filter:'spell',delta:-1}]
 ]){
  const edit=structuredClone(originals[id(n)])
  change(edit.recipe)
  assert.throws(()=>readEdits(JSON.stringify({version:2,cards:{[id(n)]:edit}})))
 }
})
test('played creature cannot trigger itself, later plays respect limits and a new turn',()=>{
 const c=structuredClone(card(54))
 const e=c.recipe.effects[0]
 e.played='any'
 e.perTurn=1
 const g=setup(c,card(3),card(3),card(3)),a=g.arena
 a.hurtHero(a.ownHero,10)
 summon(g)
 assert.equal(a.shown[a.ownHero],20)
 assert.ok(g.equip(2)&&g.equip(3))
 assert.equal(a.shown[a.ownHero],22)
 assert.ok(g.turn()&&g.turn()&&g.equip(4))
 assert.equal(a.shown[a.ownHero],24)
})
test('turn cursor keeps full match history, fixed prices win, source entering late cannot renew discount',()=>{
 const g=setup(card(3)),a=g.arena
 assert.ok(g.equip(1))
 a.insert(card(58),0)
 const w=card(12)
 g.hand.add(w,0,2)
 assert.equal(g.hand.cost(w),3)
 assert.ok(g.turn()&&g.turn())
 assert.equal(g.hand.cost(w),1)
 assert.equal(g.hand.cost(g.hand.cards[0].card),2)
 assert.equal(g.played.length,1)
 g.reset()
 assert.equal(g.played.length,0)
})
test('a new price source cannot retroactively discount its own payment in the log',()=>{
 const c=structuredClone(card(58))
 c.recipe.firstPrice.filter='any'
 const g=setup(c)
 summon(g)
 assert.equal(g.hand.mana,6)
 assert.match(g.log.join(' '),/−4 маны/)
})
