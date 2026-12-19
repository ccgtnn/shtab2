import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {observe,actions,layout,execute,settle} from '../src/ai/simulator.ts'
import {plan,evaluate} from '../src/ai/tactics.ts'
import {direct,forecast} from '../src/ai/forecast.ts'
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
    assert.deepEqual(actions(observe(g)),[])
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

function position(foes,life,mana=0){
  const g=game(),a=g.arena
  for(const [attack,hp] of foes)a.insert(unit(attack,hp),a.row(0).length,true)
  g.turn()
  while(g.hand.cards.length)g.hand.remove()
  g.hand.setMana(mana)
  a.hurtHero(a.ownHero,30-life)
  return g
}
const recipe=n=>pool.find(c=>c.cardId==='VB-B2000'+String(n).padStart(3,'0'))

test('seven against seven: finish by attacking the hero before exploring 49 trades',()=>{
  const g=position(Array(7).fill([1,3]),30),a=g.arena
  for(let i=0;i<7;i++)a.insert(unit(4,5),i,true)
  a.hurtHero(a.enemyHero,2)
  const result=plan(observe(g))
  assert.equal(result.lethal,true)
  assert.equal(result.steps.length,7)
  assert.ok(result.visited<=96)
  for(const move of result.steps){
    assert.ok(execute(g,move,layout(g))&&settle(g,move))
  }
  assert.equal(a.shown[a.enemyHero],0)
})
test('protect the hero even when the necessary trade loses a valuable attacker',()=>{
  const g=position([[3,2]],3),a=g.arena
  const id=a.insert(unit(8,3),0,true)
  const enemy=a.row(1)[0]
  assert.equal(plan(observe(g)).steps[0]?.to,enemy)
  g.states.freeze(enemy)
  assert.deepEqual(plan(observe(g)).steps[0],{kind:'attack',id,to:a.enemyHero})
})
test('do not spend flexible removal on a full-health hero without pressure',()=>{
  const g=position([],30,4)
  g.hand.add(recipe(42))
  const line=plan(observe(g))
  assert.ok(!line.steps.some(s=>s.kind==='cast'))
  g.arena.hurtHero(g.arena.enemyHero,24)
  assert.equal(plan(observe(g)).lethal,true)
})
test('do not cast a temporary attack buff after the last attack',()=>{
  const g=position([],30,2)
  const id=g.arena.insert(unit(1,10),0,true)
  g.hand.add(recipe(47))
  const move={kind:'attack',id,to:g.arena.enemyHero}
  assert.ok(execute(g,move,layout(g))&&settle(g,move))
  assert.ok(!plan(observe(g)).steps.some(s=>s.kind==='cast'))
})
test('burn is worth applying before it deals damage at the next turn start',()=>{
  const g=position([],30,2)
  g.hand.add(recipe(31))
  g.duel.active.powerUsed=true
  assert.equal(plan(observe(g)).steps[0]?.to,g.arena.enemyHero)
})

test('setup before payoff: use freezing to enable the bonus draw',()=>{
  const g=position([[2,4]],30,4)
  g.hand.add(recipe(25))
  g.hand.add(recipe(21))
  const line=plan(observe(g))
  assert.deepEqual(line.steps.map(m=>m.id),g.hand.cards.map(x=>x.id).reverse())
})
test('turn-only growth combo still wins when the unit can attack',()=>{
  const g=position([],30,3),a=g.arena
  a.insert(unit(1,5),0,true)
  g.hand.add(recipe(46))
  g.hand.add(recipe(47))
  a.hurtHero(a.enemyHero,22)
  const line=plan(observe(g))
  assert.equal(line.lethal,true)
  assert.equal(line.steps.at(-1).to,a.enemyHero)
})
test('a full row cannot hide lethal and a small budget must still return a move',()=>{
  const g=position([],30),a=g.arena
  for(let i=0;i<7;i++)a.insert(unit(5,2),i,true)
  const line=plan(observe(g),1)
  assert.equal(line.visited,1)
  assert.equal(line.steps[0]?.to,a.enemyHero)
})


test('public threat includes weapon and both swings, respects guard, freeze and armor',()=>{
  const g=position([],30),a=g.arena
  const id=a.insert(unit(3,2),0,true)
  g.states.grant(id,{windfury:true})
  g.gear.equip(g.duel.active.seat,{attack:2,durability:1,cardId:'gear'})
  a.hurtHero(a.enemyHero,22)
  assert.ok(direct(g))
  g.states.grant(a.enemyHero,{armor:1})
  assert.ok(!direct(g))
  g.states.grant(a.enemyHero,{armor:0})
  g.states.freeze(a.ownHero)
  assert.ok(!direct(g))
  g.states.grant(a.ownHero,{freeze:false})
  const guard=a.placeRight(1,unit(1,2))
  g.states.grant(guard,{taunt:true})
  assert.ok(!direct(g))
})
test('next turn restores enemy mana and hero power, without modifying either live hand',()=>{
  const g=game(),a=g.arena
  g.duel.rival.maximum=1
  g.duel.rival.powerUsed=true
  const guard=a.insert(unit(1,2),0,true)
  g.states.grant(guard,{taunt:true})
  a.hurtHero(a.ownHero,29)
  const sizes=g.duel.players.map(p=>[p.remaining,p.hand.cards.length])
  assert.ok(forecast(observe(g),evaluate)<-900)
  assert.deepEqual(g.duel.players.map(p=>[p.remaining,p.hand.cards.length]),sizes)
  assert.ok(g.duel.rival.powerUsed)
  assert.equal(g.duel.turn,1)
  g.states.grant(a.ownHero,{armor:1})
  assert.ok(forecast(observe(g),evaluate)>-900)
})
