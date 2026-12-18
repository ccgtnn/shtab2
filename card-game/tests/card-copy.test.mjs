import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {cardText} from '../src/arena/inspect.ts'
import {copyCards} from '../src/arena/cardCopy.ts'

const copy={action:'copyCards',target:'free',from:'hand',side:'enemy',order:'random',amount:1,copies:1}
function card(n,step,when='play'){
 const e=structuredClone(prototypeFor(cards[n-1])),id='VB-12345678'
 if(step)e.recipe.effects=[{when,steps:[step]}]
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
function game(c){
 const g=new Match([c])
 g.reset(0,1,0)
 return g
}
function enter(g,id=1){
 const layout=()=>g.layout(390,844,read(null,'phone'))
 const b=layout(),p=g.field.expanded()[0]
 g.motion.place(g.hand.cards,b.hand,b.cards)
 assert.ok(g.aim(id,p,true,b)&&g.drop(p,b))
 layout()
 g.play.advance(5000)
 g.advance(1)
}
test('053 · random hand copy does not move or disclose the source and does not inherit a discount',()=>{
 const c=card(53),g=game(c),other=g.opposingHand
 assert.ok(!g.cast(1))
 assert.equal(g.hand.mana,6)
 assert.equal(g.played.length,0)
 other.add(card(6))
 other.add(card(84),-3)
 const original=other.cards[1].card
 let rolls=0
 g.random=()=>{rolls++;return .99}
 assert.equal(g.reason(1),'')
 assert.equal(rolls,0)
 assert.ok(g.cast(1))
 assert.equal(rolls,1)
 const item=g.hand.cards[0].card
 assert.deepEqual(item,original)
 assert.notEqual(item,original)
 assert.equal(g.hand.cost(item),5)
 assert.equal(other.cost(original),2)
 assert.equal(other.cards.length,2)
 assert.equal(g.hand.mana,5)
 assert.ok(!g.log.join(' ').includes(original.name))
 assert.match(cardText(c),/случайной карты из руки противника/)
})
test('055 · last opposing spell survives reversal, only paid plays enter history',()=>{
 const g=new Match([]),first=card(6),mirror=card(55)
 g.random=()=>.999
 g.startDuel(Array(8).fill(first),Array(8).fill(mirror))
 g.hand.setMana(10)
 assert.ok(g.cast(1))
 assert.equal(g.arena.row(0).length,3)
 assert.equal(g.played.length,1)
 g.layout(390,844,read(null,'phone'))
 g.field.advance(5000)
 assert.ok(g.turn())
 g.hand.setMana(10)
 assert.ok(g.cast(1))
 const item=g.hand.cards.at(-1)
 assert.deepEqual(item.card,first)
 assert.equal(g.hand.cost(item.card),first.cost-1)
 assert.equal(g.played.length,2)
 assert.match(cardText(mirror),/последней.*противником.*1 ману меньше/)
 assert.ok(g.cast(item.id))
 assert.equal(g.arena.row(0).length,3)
 g.reset()
 assert.equal(g.played.length,0)
})
test('056 · distinct deck slots, no depletion, no reorder, no fatigue',()=>{
 const c=card(56),g=new Match([]),deck=[card(84),card(6),card(4),card(80),card(80),card(80),card(80)]
 g.random=()=>.999
 g.startDuel(Array(9).fill(c),deck)
 g.hand.setMana(10)
 const p=g.duel.rival
 const before=p.deckSnapshot()
 assert.equal(before.length,3)
 g.random=()=>0
 assert.ok(g.cast(1))
 const result=g.hand.cards.slice(-2).map(x=>x.card)
 assert.equal(new Set(result.map(x=>x.name)).size,2)
 assert.ok(result.every(x=>before.some(y=>y.name===x.name)))
 assert.deepEqual(p.deckSnapshot(),before)
 assert.equal(p.fatigue,0)
 assert.equal(p.remaining,3)
 assert.equal(p.draw(),'card')
 assert.equal(p.hand.cards.at(-1).card.name,before[0].name)
 assert.match(cardText(c),/2 случайных карт из колоды противника/)
})
test('own hand excludes the casting slot and fixed price expires on leaving hand',()=>{
 const g=game(card(6,{...copy,side:'ally',fixed:0,copies:2}))
 assert.ok(!g.cast(1))
 const original=card(84)
 g.hand.add(original)
 assert.ok(g.cast(1))
 const [a,b,c]=g.hand.cards.map(x=>x.card)
 assert.equal(g.hand.cost(a),5)
 assert.equal(g.hand.cost(b),0)
 assert.notEqual(b,c)
 g.hand.remove(g.hand.cards[1].id)
 g.hand.add(b)
 assert.equal(g.hand.cost(g.hand.cards.at(-1).card),5)
})
test('full hand only uses the slot freed by payment, filters precede selection',()=>{
 const g=game(card(6,{...copy,kind:'creature',minCost:5,maxCost:5,copies:4,amount:2,delta:-7}))
 for(let i=0;i<9;i++)g.hand.add(card(4))
 for(const n of [6,4,84,89])g.opposingHand.add(card(n))
 assert.ok(g.cast(1))
 assert.equal(g.hand.cards.length,10)
 const item=g.hand.cards.at(-1).card
 assert.equal(item.name,card(84).name)
 assert.equal(g.hand.cost(item),0)
})
test('own history excludes the battlecry source, cancelled targets leave no entry',()=>{
 const step={...copy,side:'ally',from:'history',order:'latest'}
 const g=game(card(4,step,'enter'))
 const original=card(80)
 g.played.push({owner:g.arena.ownHero,card:original})
 enter(g)
 assert.equal(g.played.length,2)
 assert.equal(g.hand.cards[0].card.name,original.name)
 const h=new Match([card(86)])
 h.reset(0,1,3)
 enter(h)
 assert.ok(h.cancelCry())
 assert.equal(h.played.length,0)
})
test('opposing deathrattle copies to the correct hand without revealing a name',()=>{
 const g=game(card(84)),a=g.arena
 a.passBoard()
 const c=card(4,copy,'death'),id=a.insert(c,0)
 g.states.grant(id,c.abilities)
 a.passBoard()
 const rows=[a.row(0),a.row(1)]
 a.destroy(id)
 new Aftermath(g,rows).advance(g,2000)
 assert.equal(g.opposingHand.cards[0].card.name,card(84).name)
 assert.equal(g.hand.cards.length,1)
})
test('equal definitions in different slots remain eligible, partial deck never draws',()=>{
 const g=game(card(84)),c=card(4)
 g.opposingHand.add(c)
 g.opposingHand.add(c)
 copyCards(g,{...copy,amount:4},true)
 assert.equal(g.hand.cards.length,3)
 assert.notEqual(g.hand.cards[1].card,g.hand.cards[2].card)
})
test('invalid source, target, price and count combinations fail import',()=>{
 const r=structuredClone(card(6).recipe)
 for(const patch of [{from:'board'},{order:'latest'},{target:'chosenUnit'},{side:'either'},{copies:0},{amount:11},{fixed:0,delta:1},{fixed:-1},{kind:'hero'},{minCost:5,maxCost:4},{filter:{}},{amount:1.5},{extra:1}]){
  r.effects[0].steps=[{...copy,...patch}]
  assert.ok(!validRecipe(r),JSON.stringify(patch))
 }
})
test('deck top and latest use filtered order, then copy each slot independently',()=>{
 const c=card(6,{...copy,from:'deck',kind:'spell',order:'top',amount:2,copies:2})
 const g=game(c),first=card(53),second=card(55)
 g.trialDeck=[card(84),first,second,card(56)]
 g.random=()=>assert.fail('ordered selection rolled')
 assert.ok(g.cast(1))
 assert.deepEqual(g.hand.cards.map(x=>x.card.name),[first.name,first.name,second.name,second.name])
 assert.equal(g.trialDeck.length,4)
 g.played.push({owner:g.arena.enemyHero,card:second},{owner:g.arena.enemyHero,card:card(4)})
 copyCards(g,{...copy,from:'history',kind:'spell',order:'latest'},true)
 assert.equal(g.hand.cards.at(-1).card.name,second.name)
})
test('reaction copies the newly played spell once per turn and respects fixed cost under a tax',()=>{
 const e=structuredClone(prototypeFor(cards[3])),id='VB-12345678'
 e.recipe.effects=[{when:'spellCast',perTurn:1,steps:[{...copy,side:'ally',from:'history',order:'latest',fixed:0}]}]
 const c=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
 const spell=card(6,{...copy})
 const g=game(spell)
 g.arena.insert(c,0)
 g.opposingHand.add(card(4))
 assert.ok(g.cast(1))
 const target=g.hand.cards.at(-1).card
 assert.equal(target.name,spell.name)
 g.hand.adjustment=()=>3
 assert.equal(g.hand.cost(target),0)
 g.reactions.emit(g,'spellCast',g.arena.ownHero)
 assert.equal(g.hand.cards.length,2)
})

test('055 · copy last visible enemy play until a more recent secret is revealed',()=>{
 const g=new Match([]),a=g.arena
 g.random=()=>.9999
 const deck=(...ids)=>[...ids,67,67,67,67,67].reverse().map(n=>card(n))
 g.startDuel(deck(9,26),deck(55,55))
 g.hand.setMana(10)
 const hero=a.ownHero
 assert.ok(g.cast(1))
 assert.ok(g.cast(2))
 assert.ok(g.turn())
 g.hand.setMana(10)
 assert.ok(g.cast(1))
 assert.equal(g.hand.cards.at(-1).card.releaseId,'VB2-009')
 assert.doesNotMatch(g.log.join(' '),/Криокапсула/)
 a.hurtHero(hero,23)
 assert.ok(g.cast(2))
 assert.equal(g.hand.cards.at(-1).card.releaseId,'VB2-026')
 assert.equal(g.hand.cost(g.hand.cards.at(-1).card),3)
 assert.match(cardText(card(55)),/последней открытой/)
})
