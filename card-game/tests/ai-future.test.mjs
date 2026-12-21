import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {observe,answer,execute,layout,settle} from '../src/ai/simulator.ts'
import {plan,evaluate} from '../src/ai/tactics.ts'
import {projectedDraws} from '../src/ai/forecast.ts'

const pool=discoveryCatalog({})
const card=id=>pool.find(c=>c.art==='vb2-'+id)
const beast=card('flawless-01'),other=card('flawless-02')
const search=card('flawless-20').recipe.effects[0].steps[0]
function setup(id,list=Array(12).fill(beast)){
  const g=new Match([],100,pool)
  g.startDuel(list,list,()=>.999)
  while(g.hand.cards.length)g.hand.remove()
  const c=card(id)
  g.hand.add(c)
  g.player.maximum=c.cost
  g.hand.setMana(c.cost)
  g.player.powerUsed=true
  assert.ok(settle(g))
  return g
}
const choice=g=>plan(observe(g)).steps[0]
function cast(g){
  const step=choice(g)
  assert.equal(step?.kind,'cast')
  assert.ok(execute(g,step,layout(g))&&settle(g,step))
}
test('filtered draw predicts anonymous cards without peeking or using live randomness',()=>{
  const g=setup('flawless-20')
  g.random=()=>assert.fail('live RNG')
  g.player.deckSnapshot=()=>assert.fail('live pile')
  Object.defineProperty(g.duel.rival,'roster',{get(){assert.fail('opponent list')}})
  const p=observe(g)
  cast(p)
  assert.equal(p.hand.cards.length,2)
  assert.ok(p.hand.cards.every(x=>x.card.name==='?'))
  assert.ok(projectedDraws.has(p.player))
  assert.equal(p.player.remaining,6)
  assert.equal(g.player.remaining,8)
  assert.equal(g.hand.cards.length,1)
})
test('filtered draw excludes visible copies and keeps sibling forecasts independent',()=>{
  const g=setup('flawless-20',[beast,beast,beast,...Array(10).fill(other)])
  g.hand.add(beast)
  g.played.push({owner:g.arena.ownHero,card:beast})
  const root=observe(g)
  for(let i=0;i<2;i++){
    const branch=observe(root)
    assert.equal(branch.player.draw(search,new Set()),'card')
    assert.equal(observe(branch).player.draw(search,new Set()),'miss')
  }
  const miss=setup('flawless-20',Array(12).fill(other))
  assert.equal(choice(miss),undefined)
  const empty=setup('flawless-20',Array(4).fill(beast))
  assert.equal(choice(empty),undefined)
})
test('distinct school forecasts do not reuse a school or suggest playable cards',()=>{
  const spell=card('cult-03')
  const g=setup('flawless-20',['fire','fire','ice'].map(school=>({...spell,school})).concat(Array(6).fill(other)))
  const p=observe(g).player,used=new Set()
  const step={action:'draw',target:'search',kind:'spell',school:'distinct',amount:3}
  assert.deepEqual([1,2,3].map(()=>p.draw(step,used)),['card','card','miss'])
  assert.deepEqual([...used].sort(),['fire','ice'])
})
test('quest and progress belong to the owner, survive observation and change perspective',()=>{
  const g=setup('cult-01')
  const owner=g.arena.ownHero
  cast(g)
  const before=evaluate(g)
  g.quests.placed(g,g.arena.enemyHero,card('cult-04'))
  assert.equal(evaluate(g),before)
  g.quests.placed(g,owner,card('cult-04'))
  assert.ok(evaluate(g)>before)
  assert.equal(observe(g).quests.get(owner).progress,1)
  assert.ok(g.turn())
  assert.equal(g.arena.enemyHero,owner)
  const withQuest=evaluate(g)
  g.quests.clear()
  assert.ok(evaluate(g)>withQuest)
})
test('ramp increases maximum, temporary mana alone is not a reason to spend a card',()=>{
  const g=setup('growth-03')
  cast(g)
  assert.equal(g.player.maximum,4)
  assert.equal(choice(setup('growth-01')),undefined)
})
test('skip one attack prefers the larger threat and does not double count freeze',()=>{
  const g=setup('cult-03')
  const small=placeCreated(g,{...beast,attack:2},false)
  const large=placeCreated(g,{...beast,attack:6},false)
  assert.equal(choice(g).to,large)
  g.states.freeze(large)
  assert.equal(choice(g).to,small)
  g.states.freeze(small)
  assert.equal(choice(g),undefined)
})
test('top selection rewards real alternatives and prefers a playable card to a distant one',()=>{
  const g=setup('cult-18')
  assert.equal(choice(g)?.kind,'cast')
  const offer={pickTop:true,cards:[{...beast,cost:10},{...other,cost:1}]}
  assert.equal(answer(offer,g),1)
  assert.equal(choice(setup('cult-18',Array(5).fill(other))),undefined)
})
test('predicted draws respect hand space and real search still finds the actual beast',()=>{
  const g=setup('flawless-20',[beast,...Array(10).fill(other)])
  while(g.hand.cards.length<10)g.hand.add(other)
  const p=observe(g).player
  assert.equal(p.draw(search,new Set()),'burn')
  assert.equal(p.hand.cards.length,10)
  assert.equal(p.draw(search,new Set()),'miss')
  assert.equal(g.player.remaining,7)
  g.hand.remove()
  assert.equal(g.player.draw(search,new Set()),'card')
  assert.equal(g.hand.cards.at(-1).card,beast)
})
test('a forced lethal takes priority over quest investment',()=>{
  const g=setup('cult-01')
  const a=g.arena
  a.hurtHero(a.enemyHero,29)
  const id=a.insert({...beast,attack:1},0,true)
  const result=plan(observe(g))
  assert.equal(result.lethal,true)
  assert.deepEqual(result.steps,[{kind:'attack',id,to:a.enemyHero}])
})
