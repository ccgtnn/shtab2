import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {playDecks} from '../src/release/duelDecks.ts'
import {observe,layout} from '../src/ai/simulator.ts'
import {chance,opponents} from '../src/ai/opponent.ts'
import {forecastRisk,threat} from '../src/ai/spellRisk.ts'
import {incoming} from '../src/ai/defense.ts'
import {plan} from '../src/ai/tactics.ts'

const pool=discoveryCatalog({}),decks=playDecks(pool)
const unit=(attack,health)=>({kind:'creature',cost:1,attack,health,name:'Отряд',art:'06',description:''})
function game(faction,mana){
  const g=new Match([],100,pool),deck=Array(30).fill(unit(1,1))
  g.startDuel(deck,deck,()=>.999,['legions',faction])
  while(g.hand.cards.length)g.hand.remove()
  g.duel.rival.maximum=mana-1
  g.hand.setMana(1)
  layout(g)
  return g
}
function risk(g){
  const view=observe(g)
  return forecastRisk(view)(view,incoming(view))
}
function crowd(g){
  for(const n of [4,4])placeCreated(g,unit(n,2),true)
  g.hand.add(unit(1,1))
  layout(g)
}
const bombard=decks.find(d=>d.id==='machine').cards.find(c=>c.kind==='spell'&&c.cost===5&&c.recipe.effects[0].steps[0].target==='allEnemies')

test('probability uses hand size and next draw without replacement',()=>{
  assert.equal(chance(0,4,5),0)
  assert.equal(chance(1,0,0),0)
  assert.equal(chance(1,0,4),.25)
  assert.equal(chance(2,1,3),1-2/4*1/3)
  assert.equal(chance(1,10,10),.5)
  assert.equal(chance(1,3,0),1)
})

test('public path evidence changes priors, hidden cards, decks and random sources do not',()=>{
  const g=game('college',4)
  const weight=()=>opponents(observe(g)).find(p=>p.path==='flame').weight
  assert.equal(weight(),.5)
  const card=decks.find(d=>d.id==='flame').cards[0]
  g.played.push({owner:g.arena.ownHero,card})
  g.played.push({owner:g.arena.enemyHero,hidden:true,get card(){assert.fail('secret')}})
  assert.equal(weight(),.5)
  g.played.push({owner:g.arena.enemyHero,card})
  assert.equal(weight(),2/3)
  crowd(g)
  placeCreated(g,unit(1,1),true)
  const before=risk(g),decision=plan(observe(g))
  assert.ok(before>0)
  const p=g.duel.rival
  for(const {id} of p.hand.cards)p.hand.replace(id,bombard)
  p.moveTopToBottom()
  p.deckSnapshot=()=>assert.fail('pile')
  Object.defineProperty(p,'roster',{get(){assert.fail('roster')}})
  g.random=()=>assert.fail('RNG')
  assert.equal(risk(g),before)
  assert.deepEqual(plan(observe(g)),decision)
})

test('hold a fragile third unit while a sweep is affordable, develop once both copies are spent',()=>{
  const g=game('sun',5)
  crowd(g)
  assert.deepEqual(plan(observe(g)).steps,[])
  g.duel.rival.maximum=3
  assert.equal(plan(observe(g)).steps[0].kind,'summon')
  g.duel.rival.maximum=4
  const id=placeCreated(g,unit(1,1),true)
  const high=risk(g)
  assert.ok(high>0)
  g.states.grant(id,{divine:true})
  assert.equal(risk(g),0)
  g.states.grant(id,{divine:false})
  const played={owner:g.arena.enemyHero,card:{...bombard,name:'Другое имя',cardId:'another'}}
  g.played.push(played)
  assert.ok(risk(g)>0&&risk(g)<high)
  g.played.push(played)
  assert.equal(risk(g),0)
  const spent=game('sun',5)
  crowd(spent)
  spent.played.push(played,played)
  assert.equal(plan(observe(spent)).steps[0].kind,'summon')
})

test('damage and hero power must fit the same turn, armor and immediate wins take priority',()=>{
  const g=game('college',4),a=g.arena
  a.hurtHero(a.ownHero,23)
  assert.equal(risk(g),0)
  g.duel.rival.maximum=5
  const unarmored=risk(g)
  assert.ok(unarmored>0)
  g.states.grant(a.ownHero,{armor:1})
  // One armor stops six damage plus the power, but two spells can deal nine.
  assert.ok(risk(g)>0&&risk(g)<unarmored)
  g.states.grant(a.ownHero,{armor:3})
  assert.equal(risk(g),0)
  g.states.grant(a.ownHero,{armor:0})
  a.insert(unit(30,1),0,true)
  layout(g)
  assert.ok(plan(observe(g)).lethal)
})

test('filtered destruction and random damage are distinct from unconditional waves',()=>{
  const hero={ally:false,hero:true,hp:7,max:30,power:0,frozen:false}
  assert.deepEqual(threat({action:'damage',target:'randomEnemy',amount:9},hero,0).face,0)
  const g=game('sun',6)
  for(let i=0;i<3;i++)placeCreated(g,unit(2,6),true)
  assert.equal(risk(g),0)
  for(const id of g.arena.row(0))g.states.grant(id,{attackBonus:1,divine:true})
  assert.ok(risk(g)>0)
})
