import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {observe,actions,layout,execute,settle} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {releaseDecks,shuffleSource} from '../src/release/duelDecks.ts'

const pool=discoveryCatalog({}),decks=releaseDecks(pool)
const unit=(attack,health)=>({kind:'creature',cost:1,attack,health,name:'Отряд',art:'06',description:''})
function game(){
  const g=new Match([],100,pool)
  g.startDuel(decks[0].cards,decks[2].cards,shuffleSource('91'),['legions','college'])
  g.hand.setMana(0)
  layout(g)
  return g
}
test('lethal through a guard uses the small attacker first, preserving the finishing blow',()=>{
  const g=game(),a=g.arena
  const guard=a.insert(unit(1,2),0,true)
  g.states.grant(guard,{taunt:true})
  g.turn()
  g.hand.setMana(0)
  const large=a.insert(unit(6,4),0,true),small=a.insert(unit(2,2),1,true)
  a.hurtHero(a.enemyHero,24)
  const before=a.shown.slice()
  const line=plan(observe(g))
  assert.equal(line.lethal,true)
  assert.deepEqual(line.steps,[{kind:'attack',id:small,to:guard},{kind:'attack',id:large,to:a.enemyHero}])
  assert.deepEqual(a.shown,before)
  assert.equal(g.attacks.remaining(small,{}),1)
  for(const move of line.steps){
    assert.ok(execute(g,move,layout(g)))
    assert.ok(settle(g,move))
  }
  assert.equal(a.shown[a.enemyHero],0)
})
test('hand, draws, enemy secrets and live randomness are not search inputs',()=>{
  const g=game()
  g.hand.setMana(4)
  const line=plan(observe(g))
  assert.ok(line.steps.length)
  const enemy=g.duel.rival
  for(const {id} of enemy.hand.cards)enemy.hand.replace(id,unit(99,99))
  for(const p of g.duel.players){
    p.moveTopToBottom()
    p.deckSnapshot=()=>assert.fail('read private pile')
  }
  g.random=()=>assert.fail('consumed live RNG')
  g.played.push({owner:g.arena.enemyHero,hidden:true,get card(){assert.fail('read secret')}})
  const visible=observe(g)
  assert.ok(visible.duel.rival.hand.cards.every(x=>x.card.name==='?'))
  assert.ok(visible.duel.active.deckSnapshot().every(c=>c.name==='?'))
  assert.deepEqual(plan(visible),line)
})
test('search respects windfury, armor, attack limits and both seats',()=>{
  for(const seat of [0,1]){
    const g=game(),a=g.arena
    if(seat)g.turn()
    g.hand.setMana(0)
    const id=a.insert(unit(4,3),0,true)
    g.states.grant(id,{windfury:true})
    g.states.grant(a.enemyHero,{armor:2})
    a.hurtHero(a.enemyHero,24)
    const line=plan(observe(g))
    assert.equal(line.lethal,true)
    assert.equal(line.steps.length,2)
    assert.ok(execute(g,line.steps[0],layout(g)))
    assert.ok(settle(g,line.steps[0]))
    assert.equal(plan(observe(g)).steps.length,1)
    g.states.freeze(id)
    assert.deepEqual(actions(observe(g)),seat?[{kind:'cast',id:g.hand.cards.find(x=>x.card.token).id,to:-1}]:[])
  }
})
test('discounted charge from hand leads to lethal without spending the real mana',()=>{
  const g=game(),a=g.arena
  while(g.hand.cards.length)g.hand.remove()
  g.hand.add({...unit(5,1),cost:7,abilities:{charge:true}},0,1)
  g.hand.setMana(1)
  a.hurtHero(a.enemyHero,25)
  const line=plan(observe(g))
  assert.equal(line.lethal,true)
  assert.deepEqual(line.steps.map(s=>s.kind),['summon','attack'])
  assert.equal(g.hand.mana,1)
  assert.equal(g.hand.cards.length,1)
  assert.equal(plan(observe(g),1).visited,1)
})
test('an unrevealed secret prevents a guaranteed win claim',()=>{
  const g=game()
  g.arena.insert(unit(30,2),0,true)
  const line=plan(observe(g),96,true)
  assert.equal(line.lethal,false)
  assert.equal(line.steps[0].to,g.arena.enemyHero)
})
