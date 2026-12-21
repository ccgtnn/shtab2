import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {layout,observe} from '../src/ai/simulator.ts'
import {forecastRisk} from '../src/ai/spellRisk.ts'
import {incoming} from '../src/ai/defense.ts'
import {plan} from '../src/ai/tactics.ts'
import {chance} from '../src/ai/opponent.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {playDecks} from '../src/release/duelDecks.ts'

const pool=discoveryCatalog({})
const unit=(attack,health,tribe)=>({kind:'creature',attack,health,tribe,name:'Отряд',cost:1,art:'06',description:''})
function position(faction,mana,hp){
  const g=new Match([],100,pool),deck=Array(30).fill(unit(1,1))
  g.startDuel(deck,deck,()=>.999,['legions',faction])
  while(g.hand.cards.length)g.hand.remove()
  g.hand.setMana(0)
  g.duel.rival.maximum=mana-1
  g.arena.hurtHero(g.arena.ownHero,30-hp)
  return g
}
function risk(g){
  layout(g)
  const v=observe(g)
  return forecastRisk(v)(v,incoming(v))
}
function choose(g){
  layout(g)
  const line=plan(observe(g),96)
  assert.ok(line.visited<=96)
  return line.steps[0]
}

test('break a likely lethal swarm until both group and hero boosts are spent',()=>{
  const g=position('growth',2,6),a=g.arena
  a.insert(unit(2,3),0,true)
  for(let i=0;i<2;i++)placeCreated(g,unit(1,1),false)
  assert.equal(choose(g).to,a.enemyHero)
  g.duel.rival.maximum=2
  assert.ok(a.row(1).includes(choose(g).to))
  const buff=playDecks(pool).find(d=>d.id==='swarm').cards.find(c=>c.cost===3&&c.recipe?.effects[0].steps[0].action==='groupStats')
  const entry={owner:a.enemyHero,card:{...buff,name:'Другое',cardId:'other'}}
  g.played.push(entry,entry)
  assert.ok(a.row(1).includes(choose(g).to)) // hero +4 and two 1/1s still win
  const hero=playDecks(pool).find(d=>d.id==='swarm').cards.find(c=>c.recipe?.effects[0].steps[0].action==='heroBoost')
  g.played.push({owner:a.enemyHero,card:hero},{owner:a.enemyHero,card:hero})
  assert.equal(choose(g).to,a.enemyHero)
  g.played.length=0
  a.hurtHero(a.enemyHero,28)
  assert.equal(choose(g).to,a.enemyHero)
})

test('tribe, attacks remaining, mana after buff and guards determine the extra damage',()=>{
  const g=position('flawless',3,6),p=g.duel.rival
  const id=placeCreated(g,unit(1,3,'beast'),false)
  placeCreated(g,unit(1,3),false)
  const probability=.5*chance(2,p.hand.cards.length,p.remaining)
  const normal=risk(g)
  assert.equal(normal,0) // spending all mana gives up the two-damage power
  p.maximum=4
  // At five mana the other profile can also finish with direct damage plus its power.
  assert.ok(Math.abs(risk(g)-2*30*probability)<1e-8)
  p.maximum=2
  g.states.grant(id,{windfury:true})
  // The second attack now supplies the missing point for the direct spell too.
  assert.ok(Math.abs(risk(g)-2*30*probability)<1e-8)
  g.states.grant(id,{skipAttack:true})
  assert.equal(risk(g),normal)
  g.states.grant(id,{freeze:true})
  assert.equal(risk(g),0)
  g.states.grant(id,{freeze:false})
  const guard=placeCreated(g,unit(1,10),true)
  g.states.grant(guard,{taunt:true})
  assert.equal(risk(g),0)
})

test('high health can become attack, directed buffs respect wards and visible damage',()=>{
  const g=position('arcanum',2,8)
  const id=placeCreated(g,unit(1,8),false)
  const high=risk(g)
  assert.ok(high>0)
  g.arena.hurt(id,3)
  assert.ok(risk(g)>0&&risk(g)<high)
  g.states.grant(id,{ward:true})
  assert.equal(risk(g),0)
})

test('a single buff goes to one attacker and ignores hidden cards and pile order',()=>{
  const g=position('sun',2,6),p=g.duel.rival
  for(let i=0;i<2;i++)placeCreated(g,unit(1,3),false)
  const before=risk(g)
  assert.ok(before>0&&before<6*chance(2,p.hand.cards.length,p.remaining))
  for(const {id} of p.hand.cards)p.hand.replace(id,unit(9,9))
  p.deckSnapshot=()=>assert.fail('pile')
  g.random=()=>assert.fail('random')
  assert.equal(risk(g),before)
})

test('a damaged survivor cannot convert pre-burn health to attack',()=>{
  const g=position('arcanum',2,7)
  const id=placeCreated(g,unit(1,8),false)
  const lethal=risk(g)
  g.states.grant(id,{burn:2})
  assert.ok(risk(g)<lethal)
  g.states.grant(id,{divine:true})
  assert.equal(risk(g),lethal)
})

test('choose the beast among equally valuable attackers when only it unlocks lethal',()=>{
  const g=position('flawless',5,6),a=g.arena
  a.insert(unit(2,3),0,true)
  placeCreated(g,unit(1,1),false)
  const beast=placeCreated(g,unit(1,1,'beast'),false)
  assert.equal(choose(g).to,beast)
})
