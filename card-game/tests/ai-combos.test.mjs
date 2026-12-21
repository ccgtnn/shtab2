import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {layout,observe,execute,settle} from '../src/ai/simulator.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {playDecks} from '../src/release/duelDecks.ts'
import {combinations,probe} from '../src/ai/combos.ts'
import {plan} from '../src/ai/tactics.ts'

const pool=discoveryCatalog({})
const cards=path=>[...new Set(playDecks(pool).find(d=>d.id===path).cards)]
const flame=cards('flame'),blade=cards('blades'),swarm=cards('swarm')
const spark=flame[0],detonate=flame[4]
const body={name:'Отряд',kind:'creature',cost:2,attack:2,health:3,art:'06',description:''}
function setup(list,n){
  const g=new Match([],100,pool),deck=Array(30).fill(flame[7])
  g.startDuel(deck,deck,()=>.999,['college','legions'])
  while(g.hand.cards.length)g.hand.remove()
  g.player.maximum=n
  g.player.powerUsed=true
  g.hand.setMana(n)
  for(const c of list)g.hand.add(c)
  layout(g)
  return g
}
function decide(g){
  const line=plan(observe(g))
  assert.ok(line.visited<=96)
  const move=line.steps[0]
  if(move)assert.ok(execute(g,move,layout(g))&&settle(g,move))
  return move
}
function next(g){
  for(let i=0;i<2;i++)assert.ok(g.turn()&&settle(g))
}

test('keep ignition for two own turns, use spare mana, then execute both casts with replanning',()=>{
  const g=setup([spark,detonate],2)
  const [first,last]=g.hand.cards
  assert.equal(combinations(observe(g))[0].delay,2)
  assert.equal(decide(g),undefined)
  next(g)
  assert.equal(combinations(observe(g))[0].delay,1)
  assert.equal(decide(g).kind,'power')
  assert.equal(decide(g),undefined)
  next(g)
  assert.equal(decide(g).id,first.id)
  assert.equal(decide(g).id,last.id)
  assert.equal(g.arena.shown[g.arena.enemyHero],25)
  assert.equal(g.states.get(g.arena.enemyHero).burn,0)
})

test('reconsider a held starter when a lethal threat appears or we can win now',()=>{
  const g=setup([spark,detonate],2),a=g.arena
  assert.equal(decide(g),undefined)
  next(g)
  const foe=placeCreated(g,{...body,attack:6,health:2},false)
  a.hurtHero(a.ownHero,24)
  layout(g)
  const result=plan(observe(g))
  assert.ok(result.steps.some(m=>m.kind==='cast'&&m.to===foe))
  a.hurtHero(a.enemyHero,28)
  const win=plan(observe(g))
  assert.equal(win.lethal,true)
  assert.equal(win.steps[0].to,a.enemyHero)
})

test('previous play and combo buffs work with distinct instances and updated costs',()=>{
  const g=setup([spark,blade[5]],2)
  assert.equal(decide(g),undefined)
  next(g)
  assert.equal(decide(g).kind,'cast')
  assert.equal(decide(g).kind,'cast')
  assert.equal(g.arena.shown[g.arena.enemyHero],24)
  const chain=setup([blade[0],blade[7]],3)
  assert.equal(decide(chain),undefined)
  next(chain)
  assert.equal(decide(chain).kind,'summon')
  assert.equal(decide(chain).kind,'summon')
  assert.equal(chain.arena.power(chain.arena.row(0)[1]),4)
  assert.deepEqual(combinations(setup([blade[5]],1)),[])
  const costly=setup([spark],9)
  costly.hand.add(detonate,0,10)
  assert.deepEqual(combinations(costly),[])
})

test('prepare a wider row for a compatible temporary buff only',()=>{
  const seeds=structuredClone(swarm[1])
  delete seeds.recipe.effects[0].steps[0].emptyDraw
  assert.equal(decide(setup([body,seeds],2)).kind,'summon')
  assert.equal(decide(setup([body,seeds,cards('tamers')[4]],2)).kind,'summon')
  const g=setup([body,seeds,swarm[4]],2)
  assert.equal(decide(g).kind,'cast')
  assert.equal(g.arena.row(0).length,2)
  next(g)
  g.arena.hurtHero(g.arena.enemyHero,24)
  const win=plan(observe(g))
  assert.ok(win.lethal)
  assert.equal(win.steps[0].kind,'cast')
})

test('future probes are bounded, do not mutate the position and never claim a win',()=>{
  const g=setup([spark,detonate],2)
  const view=observe(g),pair=combinations(view)[0]
  view.random=()=>assert.fail('live randomness')
  for(const p of view.duel.players)p.deckSnapshot=()=>assert.fail('hidden order')
  assert.equal(probe(view,pair).visited,2)
  for(const n of [1,2,3,4,12,96]){
    const result=plan(view,n)
    assert.ok(result.visited<=n)
    assert.equal(result.lethal,false)
  }
  assert.equal(view.hand.cards.length,2)
  assert.equal(view.hand.mana,2)
  assert.equal(view.duel.active.maximum,2)
  assert.equal(view.arena.shown[view.arena.enemyHero],30)
  assert.equal(plan(view,96,true).steps[0].kind,'cast')
  for(let i=0;i<7;i++)g.hand.add(body)
  assert.deepEqual(combinations(g),[])
})
