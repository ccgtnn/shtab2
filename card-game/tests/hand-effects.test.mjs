import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'

function card(n){
 const key='VB-12345678'
 return editedCard(key,readEdits(JSON.stringify({version:2,cards:{[key]:prototypeFor(cards[n-1])}})))
}
const layout=g=>g.layout(390,844,read(null,'phone'))
function trial(n){
 const g=new Match([card(n)])
 g.reset(2,1,2)
 layout(g)
 return g
}
test('019 · withdraw before damage, no death events, no rebirth, no expired bonuses',()=>{
 const g=trial(19),a=g.arena,c=card(35),id=a.insert(c,0)
 g.states.grant(id,{...c.abilities,rebirth:true,growth:4,attackBonus:5,burn:2,spellPower:3})
 g.states.grant(a.enemyHero,{burn:2})
 layout(g)
 const other=a.row(0)[1],enemy=a.row(1)[0]
 assert.ok(!g.cast(1,enemy))
 assert.ok(g.cast(1,id))
 assert.equal(g.hand.mana,3)
 assert.equal(g.hand.cards.length,1)
 assert.equal(g.hand.cards[0].card.health,3)
 assert.ok(!a.row(0).includes(id))
 g.advance(5000)
 assert.deepEqual([a.shown[other],a.shown[enemy]],[2,2])
 assert.ok(!g.aftermath&&!a.row(0).includes(id))
 assert.equal(g.hand.cards.length,1)
})
test('039 · payment frees a slot, price applies once and only to the returned instance',()=>{
 const g=trial(39),a=g.arena,c=card(80),id=a.insert(c,0)
 for(let i=0;i<9;i++)g.hand.add(c)
 assert.ok(g.cast(1,id))
 const item=g.hand.cards.at(-1)
 assert.equal(g.hand.cards.length,10)
 assert.equal(g.hand.cost(item.card),6)
 assert.equal(g.hand.cost(c),4)
 assert.equal(g.hand.creature(item.id),undefined)
 g.hand.setMana(7)
 const replay=g.hand.summon(item.id,unit=>a.insert(unit,0))
 assert.equal(g.hand.mana,1)
 assert.equal(a.card(replay).cost,4)
 assert.ok(g.needsLayout)
})
for(const full of [false,true])test('039 · inactive owner, full='+full,()=>{
 const c=card(80),spell=card(39),g=new Match([c,spell]),a=g.arena
 g.startDuel(Array(15).fill(c),Array(15).fill(spell))
 const id=a.insert(c,0)
 assert.ok(g.turn())
 layout(g)
 const owner=g.duel.rival.hand
 if(full)for(let i=0;i<10;i++)owner.add(c)
 const size=owner.cards.length,before=g.hand.cards.length
 g.hand.setMana(5)
 g.states.grant(id,{ward:true})
 assert.ok(!g.cast(1,id))
 g.states.grant(id,{ward:false})
 assert.ok(g.cast(1,id))
 assert.equal(g.hand.cards.length,before-1)
 assert.equal(owner.cards.length,full?10:size+1)
 assert.equal(owner.cost(owner.cards.at(-1).card),full?4:6)
 assert.ok(!a.row(1).includes(id))
 assert.ok(!g.aftermath)
})
test('022 · live conditional discount, hero counts, missing condition reverts before payment',()=>{
 const g=trial(22),a=g.arena,c=g.hand.cards[0].card
 g.hand.setMana(1)
 g.states.freeze(a.ownHero)
 assert.equal(g.hand.cost(c),2)
 g.states.freeze(a.enemyHero)
 assert.equal(g.hand.cost(c),1)
 g.states.grant(a.enemyHero,{freeze:false})
 assert.ok(!g.cast(1,a.enemyHero))
 g.states.freeze(a.row(1)[0])
 assert.ok(g.cast(1,a.enemyHero))
 assert.equal(g.hand.mana,0)
 g.advance(5000)
 assert.equal(a.shown[a.enemyHero],22)
})
test('reject return without unit, bad price or invalid condition',()=>{
 const r=structuredClone(card(39).recipe),s=r.effects[0].steps[0]
 s.target='chosenCharacter'
 assert.ok(!validRecipe(r))
 s.target='chosenUnit'
 s.steps[0].amount=100
 assert.ok(!validRecipe(r))
 const p=structuredClone(card(22).recipe)
 p.effects[0].price.test.frozen='yes'
 assert.ok(!validRecipe(p))
})

test('return after lethal contact skips the dead target, nonlethal return skips later directed steps',()=>{
 for(const damage of [1,6]){
  const g=trial(39),a=g.arena,to=a.row(0)[0]
  const sequence=g.hand.cards[0].card.recipe.effects[0].steps[0]
  sequence.steps=[{op:'damage',amount:damage},{op:'returnHand',amount:-5},{op:'health',amount:5},
    {op:'armor',amount:1}]
  assert.ok(g.cast(1,to))
  assert.equal(g.hand.cards.length,0)
  g.advance(5000)
  assert.equal(g.hand.cards.length,damage===1?1:0)
  if(damage===1)assert.equal(g.hand.cost(g.hand.cards[0].card),0)
  assert.equal(a.shown[to],0)
  assert.equal(g.states.get(a.ownHero).armor,5)
 }
})
test('price adjustment does not stack for multiple targets and composes with spell auras',()=>{
 const g=trial(22),a=g.arena,c=g.hand.cards[0].card
 for(const target of a.row(1))g.states.freeze(target)
 assert.equal(g.hand.cost(c),1)
 g.states.grant(a.row(1)[0],{auras:[{kind:'tax',amount:2}]})
 assert.equal(g.hand.cost(c),3)
 g.states.grant(a.row(0)[0],{auras:[{kind:'discount',amount:3}]})
 assert.equal(g.hand.cost(c),0)
})
