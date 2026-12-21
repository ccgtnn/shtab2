import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {observe,actions,layout,execute,settle} from '../src/ai/simulator.ts'
import {plan,search} from '../src/ai/tactics.ts'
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
  const puzzle=plan(observe(g),32,false,undefined,'win')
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
  assert.deepEqual(plan(visible,32,false,undefined,'win'),puzzle)
  assert.ok(puzzle.visited<=32)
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

test('search keeps a charge before a temporary group buff despite larger bodies',()=>{
  const g=game(),a=g.arena
  while(g.hand.cards.length)g.hand.remove()
  g.hand.setMana(6)
  g.player.powerUsed=true
  for(let i=0;i<3;i++)a.insert({...unit(1,2),tribe:'beast'},i,true)
  for(let i=0;i<5;i++)g.hand.add({...unit(6,8),cost:6})
  g.hand.add({...unit(2,1),tribe:'beast',abilities:{charge:true},cost:3})
  g.hand.add({...pool.find(c=>c.recipe?.effects.some(e=>e.steps.some(s=>
    s.action==='groupStats'&&s.duration==='turn'&&s.attack===2&&s.filter?.tribe==='beast'))),cost:3})
  a.hurtHero(a.enemyHero,17)
  const result=plan(observe(g))
  assert.ok(result.visited<=96)
  assert.equal(result.lethal,true)
  assert.deepEqual(result.steps.slice(0,2).map(m=>m.kind),['summon','cast'])
})

test('a preparation can bring a hostile unit into range of filtered removal',()=>{
  const g=game(),a=g.arena
  const target=a.insert(unit(2,9),0,true)
  a.insert(unit(5,6),1,true)
  a.insert(unit(4,5),2,true)
  g.turn()
  g.player.powerUsed=true
  while(g.hand.cards.length)g.hand.remove()
  const spell=step=>({kind:'spell',cost:2,spell:'spark',name:'Тест',art:'06',description:'',
    recipe:{version:2,keywords:[],effects:[{when:'play',steps:[step]}]}})
  g.hand.add(spell({action:'sequence',target:'chosenUnit',steps:[{op:'attack',amount:2}]}))
  g.hand.add(spell({action:'destroy',target:'allOthers',
    filter:{side:'either',health:'any',limit:{stat:'attack',op:'min',value:4}}}))
  for(let i=0;i<4;i++)g.hand.add({...unit(2,2),cost:3})
  g.hand.setMana(4)
  const result=plan(observe(g))
  assert.deepEqual(result.steps.map(s=>s.to),[target,-1])
  for(const move of result.steps){
    assert.ok(execute(g,move,layout(g))&&settle(g,move))
  }
  assert.deepEqual(a.row(1),[])
})

test('a clear targets the last unit even when attacking the hero would win',()=>{
  const g=game(),a=g.arena
  const enemy=a.insert(unit(1,2),0,true)
  g.turn()
  g.hand.setMana(0)
  const id=a.insert(unit(4,4),0,true)
  a.hurtHero(a.enemyHero,26)
  const view=observe(g)
  assert.equal(plan(view).steps[0].to,a.enemyHero)
  const clear=plan(view,96,false,undefined,'clear')
  assert.deepEqual(clear.steps,[{kind:'attack',id,to:enemy}])
  assert.equal(clear.lethal,false)
  assert.equal(plan(view,96,false,undefined,'win').lethal,true)
  assert.equal(a.shown[enemy],2)
})

test('objective search pays for every step and respects enemy armor and hidden secrets',()=>{
  const g=game(),a=g.arena
  a.insert(unit(3,2),0,true)
  a.insert(unit(4,2),1,true)
  a.hurtHero(a.enemyHero,24)
  g.states.grant(a.enemyHero,{armor:1})
  const limited=plan(observe(g),1,false,undefined,'win')
  assert.equal(limited.visited,1)
  assert.equal(limited.lethal,false)
  const full=plan(observe(g),8,false,undefined,'win')
  assert.equal(full.lethal,true)
  assert.equal(full.steps.length,2)
  assert.equal(plan(observe(g),8,true,undefined,'win').lethal,false)
  g.states.grant(a.enemyHero,{armor:5})
  assert.equal(plan(observe(g),8,false,undefined,'win').lethal,false)
})

test('battle verifies a full attacking row without spending the budget on permutations',()=>{
  const g=game(),a=g.arena
  for(let i=0;i<7;i++)a.insert(unit(3,2),i,true)
  a.hurtHero(a.enemyHero,9)
  const result=plan(observe(g),12)
  assert.ok(result.visited<=12)
  assert.equal(result.lethal,true)
  assert.equal(result.steps.length,7)
  assert.equal(a.shown[a.enemyHero],21)
  for(const step of result.steps)assert.ok(execute(g,step,layout(g))&&settle(g,step))
  assert.equal(a.shown[a.enemyHero],0)
})

test('a fast finish shares the PvE frame counter and cannot bypass a secret or a short budget',()=>{
  const g=game(),a=g.arena
  for(let i=0;i<6;i++)a.insert(unit(5,3),i,true)
  const view=observe(g)
  const generator=search(view,6)
  assert.equal(generator.next().done,false)
  const result=generator.next()
  assert.equal(result.done,true)
  assert.deepEqual(result.value,plan(view,6))
  assert.ok(result.value.lethal)
  assert.equal(result.value.visited,6)
  const short=plan(view,5)
  assert.equal(short.visited,5)
  assert.equal(short.lethal,false)
  assert.equal(plan(view,6,true).lethal,false)
})
