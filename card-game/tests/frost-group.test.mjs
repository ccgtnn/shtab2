import test from 'node:test'
import assert from 'node:assert/strict'
import {read} from '../src/arena/layout.ts'
import {Match} from '../src/arena/match.ts'
import {originals} from '../src/release/library.ts'
import {editedCard,readEdits,duplicate} from '../src/domain/edits.ts'
import {spellTarget} from '../src/arena/targets.ts'
import {cardText} from '../src/arena/inspect.ts'
const key=n=>'VB-B2000'+String(n).padStart(3,'0')
const card=n=>editedCard(key(n),originals)
function layout(g){
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 return b
}
function setup(n,count=7){
 const g=new Match([card(n)])
 g.reset(1,1,count)
 g.hand.setMana(10)
 layout(g)
 return g
}
function playUnit(g){
 const b=layout(g),p=g.field.expanded()[0]
 assert.ok(g.aim(g.hand.cards[0].id,p,true,b)&&g.drop(p,b))
 layout(g)
 g.play.advance(5000)
 g.advance(1)
}
test('024 · no rolls on preview or rejected cast, three distinct contacts despite repeated random values',()=>{
 const g=setup(24),a=g.arena
 let rolls=0
 g.random=()=>{rolls++;return 0}
 const c=card(24)
 assert.equal(spellTarget(c.spell,c.recipe),'free')
 assert.equal(g.reason(1),'')
 assert.equal(g.cast(1,a.enemyHero),false)
 assert.equal(rolls,0)
 assert.ok(g.cast(1))
 const cast=g.cries.frost.cast
 assert.equal(rolls,3)
 assert.deepEqual(cast.targets,a.row(1).slice(0,3))
 g.advance(cast.flightMs-1)
 assert.ok(!a.row(1).some(id=>g.states.get(id).freeze))
 a.paused=true
 g.advance(500)
 a.paused=false
 g.layout(1280,720,read(null))
 g.advance(1)
 assert.deepEqual(a.row(1).filter(id=>g.states.get(id).freeze),cast.targets)
 assert.ok(!g.states.get(a.enemyHero).freeze)
 g.advance(5000)
 assert.equal(g.hand.mana,7)
 assert.match(g.log.join(' '),/Полярная ночь/)
 assert.doesNotMatch(g.log.join(' '),/−0/)
})
test('024 · empty row and immunity cannot consume mana, ward and cloak do not stop an area spell',()=>{
 const g=setup(24,0)
 assert.equal(g.cast(1),false)
 assert.equal(g.hand.mana,10)
 g.reset(1,1,2)
 layout(g)
 const [x,y]=g.arena.row(1)
 g.states.grant(x,{barrier:true})
 g.states.grant(y,{ward:true,cloak:true,divine:true})
 g.random=()=>{throw Error('unnecessary roll')}
 assert.ok(g.cast(1))
 g.advance(5000)
 assert.ok(!g.states.get(x).freeze)
 assert.ok(g.states.get(y).freeze&&g.states.get(y).divine)
})
test('027 · only previously frozen units take damage with spell power, armor, shield and deaths',()=>{
 const g=setup(27),a=g.arena
 const [x,y,z,v,w]=a.row(1)
 g.states.grant(0,{spellPower:2})
 for(const id of [x,y,z,v])g.states.freeze(id)
 g.states.grant(y,{armor:3})
 g.states.grant(z,{divine:true})
 g.states.grant(v,{barrier:true})
 const before=a.shown[w]
 assert.ok(g.cast(1))
 g.advance(5000)
 assert.equal(a.shown[x],0)
 assert.equal(a.shown[y],1)
 assert.equal(a.shown[z],2)
 assert.ok(!g.states.get(z).divine)
 assert.equal(a.shown[v],5)
 assert.equal(a.shown[w],before)
 assert.ok(g.states.get(w).freeze)
 assert.ok(g.graveyard.some(e=>e.card.health===4))
})
test('028 · hero and units freeze, next three ice spells only, no charge on cancellation, survives source loss',()=>{
 const g=setup(28,2),a=g.arena
 const ice=card(24),fire={...ice,school:'fire'}
 const prices=[]
 const onFreeze=g.states.onFreeze
 g.states.onFreeze=id=>{prices.push(g.hand.cost(ice));onFreeze(id)}
 playUnit(g)
 assert.equal(g.hand.cost(ice),3)
 assert.ok(!g.turn())
 g.advance(5000)
 assert.deepEqual(prices,[3,3,3])
 assert.ok(g.states.get(a.enemyHero).freeze)
 assert.ok(a.row(1).every(id=>g.states.get(id).freeze))
 assert.equal(g.hand.cost(ice),1)
 assert.equal(g.hand.cost(fire),3)
 g.states.silence(a.row(0)[0])
 assert.equal(g.hand.cost(ice),1)
 assert.ok(g.turn()&&g.turn())
 g.hand.add(fire)
 assert.ok(g.cast(g.hand.cards.at(-1).id))
 g.advance(5000)
 for(let i=0;i<3;i++){
  g.hand.add({...ice})
  const id=g.hand.cards.at(-1).id
  assert.equal(g.cast(id,a.enemyHero),false)
  assert.equal(g.hand.cost(ice),1)
  assert.ok(g.cast(id))
  g.advance(5000)
 }
 assert.equal(g.hand.cost(ice),3)
 g.reset()
 assert.equal(g.hand.cost(ice),3)
})
test('028 · empty enemy row still hits hero and gives school discount',()=>{
 const g=setup(28,0)
 playUnit(g)
 g.advance(4000)
 assert.ok(g.states.get(g.arena.enemyHero).freeze)
 assert.equal(g.hand.cost(card(24)),1)
})
test('frost rules survive duplication, reject malformed selectors, misplaced and nonterminal actions',()=>{
 for(const n of [24,27,28]){
  const id=key(n),load=edit=>readEdits(JSON.stringify({version:2,cards:{[id]:edit}}))
  assert.equal(cardText(editedCard(id,load(duplicate(id,originals)))),cardText(card(n)))
  const patch=structuredClone(originals[id]),steps=patch.recipe.effects[0].steps
  for(const change of n===28?[{count:0},{school:'oops'},{delta:0}]:[{limit:0},{limit:8},{frozenDamage:-1},{extra:true}]){
   const c=structuredClone(patch)
   Object.assign(c.recipe.effects[0].steps.at(-1),change)
   assert.throws(()=>load(c))
  }
  if(n===28){
   assert.deepEqual(steps.map(s=>s.action),['freezeGroup','schoolPrice'])
   steps.reverse()
   assert.doesNotThrow(()=>load(patch))
   steps.reverse()
   steps.push({action:'armor',target:'ownHero',amount:1})
   assert.throws(()=>load(patch))
  }
 }
})
test('simultaneous freeze triggers the first-only listener once and keeps all targets in the log',()=>{
 const g=setup(24,3),a=g.arena
 a.insert(card(23),0)
 layout(g)
 const before=g.states.get(a.ownHero).armor
 assert.ok(g.cast(1))
 g.advance(5000)
 assert.equal(g.states.get(a.ownHero).armor,before+2)
 const line=g.log.find(s=>s.includes('Полярная ночь'))
 for(const i of [1,2,3])assert.ok(line.includes('№'+i))
 assert.equal(line.match(/заморозка/gi)?.length,1)
})
test('school charges stay with the caster across board flips, stack and count a free spell',()=>{
 const g=setup(28),deck=Array(10).fill(card(28))
 g.startDuel(deck,deck)
 g.hand.setMana(10)
 playUnit(g)
 g.advance(4000)
 const ice=card(24),a=g.arena
 assert.equal(g.hand.cost(ice),1)
 assert.ok(g.turn())
 assert.equal(g.hand.cost(ice),3)
 assert.equal(g.opposingHand.cost(ice),1)
 assert.ok(g.turn())
 const rule={action:'schoolPrice',target:'free',count:1,school:'ice',delta:-1}
 g.schoolPrices.add(a.ownHero,rule)
 assert.equal(g.hand.cost(ice),0)
 g.hand.add(ice)
 const id=g.hand.cards.at(-1).id
 assert.equal(g.cast(id),false)
 assert.equal(g.hand.cost(ice),0)
 const other=structuredClone(ice)
 other.recipe.effects[0].steps[0].scope='enemies'
 g.hand.add(other)
 layout(g)
 const mana=g.hand.mana
 assert.ok(g.cast(g.hand.cards.at(-1).id))
 assert.equal(g.hand.mana,mana)
 assert.equal(g.hand.cost(ice),1)
 assert.equal(rule.count,1)
})
test('school price consumed once per paid card, regardless of a matching fixed price',()=>{
 const g=setup(28,1)
 playUnit(g)
 g.advance(4000)
 const ice=card(24)
 g.hand.add(ice,0,2)
 assert.equal(g.hand.cost(g.hand.cards[0].card),2)
 assert.ok(g.cast(g.hand.cards[0].id))
 assert.ok(g.log.some(line=>line.includes('осталось применений: 2')))
})
test('custom frost then price · no targets still grants a different school modifier',()=>{
 const g=setup(28,0),unit=g.hand.cards[0].card
 const [wave,price]=unit.recipe.effects[0].steps
 unit.recipe=structuredClone(unit.recipe)
 unit.recipe.effects[0].steps=[{...wave,scope:'units'},{...price,school:'fire',count:1,delta:2}]
 playUnit(g)
 assert.equal(g.hand.cost(card(42)),6)
 assert.equal(g.hand.cost(card(24)),3)
 assert.ok(!g.casting)
})
test('legacy price before frost remains immediate and a reset discards pending effects',()=>{
 const old=setup(28,1),unit=old.hand.cards[0].card
 unit.recipe=structuredClone(unit.recipe)
 unit.recipe.effects[0].steps.reverse()
 playUnit(old)
 assert.equal(old.hand.cost(card(24)),1)
 const g=setup(28,1)
 playUnit(g)
 g.reset()
 g.advance(5000)
 assert.equal(g.hand.cost(card(24)),3)
})

test('release text explains the triggering hit, frozen targets and order',()=>{
 for(const n of [3,12])assert.match(cardText(card(n)),/удар[а]? этим оружием/)
 assert.match(cardText(card(25)),/вражеский герой или хотя бы одно его существо/)
 assert.match(cardText(card(28)),/заморозьте.*затем.*следующие 3/)
})
