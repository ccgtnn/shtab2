import test from 'node:test'
import assert from 'node:assert/strict'
import {game,position,recipe,unit} from './tacticsFixture.mjs'
import {observe,settle} from '../src/ai/simulator.ts'
import {plan,evaluate} from '../src/ai/tactics.ts'
import {forecast} from '../src/ai/forecast.ts'

test('trade the small attacker to protect a high attack ally on the next turn',()=>{
  const g=position([[2,2]],30),a=g.arena
  const small=a.insert(unit(2,2),0,true)
  a.insert(unit(8,2),1,false)
  const to=a.row(1)[0]
  assert.deepEqual(plan(observe(g)).steps[0],{kind:'attack',id:small,to})
  g.states.freeze(to)
  assert.equal(plan(observe(g)).steps[0].to,a.enemyHero)
})
test('a guard is insufficient if a cheap hit opens lethal for a second attacker',()=>{
  const g=position([[1,1],[6,8]],6),a=g.arena
  const guard=a.insert(unit(2,1),0,false)
  g.states.grant(guard,{taunt:true})
  const before=a.shown.slice()
  assert.ok(forecast(observe(g),evaluate)<-900)
  assert.deepEqual(a.shown,before)
  g.states.grant(guard,{divine:true})
  assert.ok(forecast(observe(g),evaluate)>-900)
})
test('freeze a small attacker that would kill an exposed valuable ally',()=>{
  const g=position([[1,1]],30,1),a=g.arena
  const target=a.row(1)[0]
  g.hand.add(recipe(21))
  const ally=a.insert(unit(8,1),0,false)
  assert.equal(plan(observe(g)).steps[0]?.to,target)
  g.states.grant(ally,{cloak:true})
  assert.ok(!plan(observe(g)).steps.length)
})
test('two attackers can combine to remove one large unit, a single hit cannot',()=>{
  const g=position([[1,1],[1,1]],30,1),a=g.arena
  g.hand.add(recipe(21))
  a.insert(unit(10,2),0,false)
  assert.ok(a.row(1).includes(plan(observe(g)).steps[0]?.to))
  const single=position([[1,1]],30,1)
  single.hand.add(recipe(21))
  single.arena.insert(unit(10,2),0,false)
  assert.equal(plan(observe(single)).steps.length,0)
})
test('protect a recurring support effect, but not a silenced copy',()=>{
  const g=position([[1,1]],30,1),a=g.arena
  const support={...unit(1,1),recipe:{version:3,keywords:[],auras:[],effects:[
    {when:'turnStart',steps:[{action:'armor',target:'ownHero',amount:2}]}
  ]}}
  const id=a.insert(support,0,false)
  g.hand.add(recipe(21))
  assert.equal(plan(observe(g)).steps[0]?.to,a.row(1)[0])
  g.states.grant(id,{silenced:true})
  assert.equal(plan(observe(g)).steps.length,0)
})
test('lethal takes precedence over preventing a profitable enemy trade',()=>{
  const g=position([[2,2]],30),a=g.arena
  a.insert(unit(2,2),0,true)
  a.insert(unit(8,2),1,false)
  a.hurtHero(a.enemyHero,28)
  const line=plan(observe(g))
  assert.ok(line.lethal)
  assert.equal(line.steps[0].to,a.enemyHero)
})
test('a guard protects an ally from combat but not the opposing damage power',()=>{
  const g=game(),a=g.arena
  const guard=a.insert(unit(2,7),0,true)
  g.states.grant(guard,{taunt:true})
  const exposed=a.insert(unit(8,1),1,true)
  g.duel.rival.maximum=1
  const risk=forecast(observe(g),evaluate)
  g.states.grant(exposed,{divine:true})
  assert.ok(forecast(observe(g),evaluate)-risk>6)
})
test('poison can kill through armor, divine shield blocks it, rebirth returns a threat',()=>{
  const g=position([[1,1]],30),a=g.arena
  const id=a.insert(unit(9,6),0,false)
  g.states.grant(id,{armor:1})
  g.states.grant(a.row(1)[0],{poison:true})
  const risk=forecast(observe(g),evaluate)
  g.states.grant(id,{divine:true})
  assert.ok(forecast(observe(g),evaluate)-risk>6)
  g.states.grant(id,{divine:false,rebirth:true})
  assert.ok(forecast(observe(g),evaluate)-risk>6)
})

test('a surviving windfury attacker can clear the guard and deal lethal with its second swing',()=>{
  const g=position([[4,3]],4),a=g.arena
  const guard=a.insert(unit(1,4),0,false),enemy=a.row(1)[0]
  g.states.grant(guard,{taunt:true})
  assert.ok(forecast(observe(g),evaluate)>-900)
  g.states.grant(enemy,{windfury:true})
  assert.ok(forecast(observe(g),evaluate)<-900)
  g.states.grant(guard,{poison:true})
  assert.ok(forecast(observe(g),evaluate)>-900)
})
test('forecast includes weapon trades but excludes suicidal retaliation and preserves durability',()=>{
  const g=position([],30),a=g.arena
  a.insert(unit(7,2),0,false)
  const seat=g.duel.rival.seat
  g.gear.equip(seat,{attack:2,durability:2,cardId:'blade'})
  function exposed(){
    const view=observe(g)
    const board=observe(view)
    assert.ok(board.turn()&&settle(board))
    return -evaluate(board)-forecast(view,evaluate)
  }
  assert.ok(exposed()>2)
  a.hurtHero(a.enemyHero,24)
  assert.ok(exposed()<1)
  assert.equal(g.gear.slot(seat).remaining,2)
})

test('sacrificing a small attacker to a guard can be stronger than a free kill by the finisher',()=>{
  const g=position([[2,1],[6,8]],6),a=g.arena
  const guard=a.insert(unit(1,2),0,false)
  g.states.grant(guard,{taunt:true})
  assert.ok(forecast(observe(g),evaluate)<-900)
  g.states.grant(a.ownHero,{armor:1})
  assert.ok(forecast(observe(g),evaluate)>-900)
})

test('returning control and lethal start-of-turn burn keep death slots until the rattle resolves',()=>{
  const g=position([[2,4],[2,1]],30),a=g.arena
  const [loan,burning]=a.row(1)
  assert.ok(a.takeControl(loan,0,true,true))
  g.states.grant(burning,{burn:1,rattle:{kind:'draw',step:{action:'draw',target:'deck',amount:1}}})
  const before=a.shown.slice()
  assert.ok(Number.isFinite(forecast(observe(g),evaluate)))
  assert.deepEqual(a.shown,before)
  assert.deepEqual(a.row(0),[loan])
  assert.ok(g.turn()&&settle(g))
  assert.deepEqual(a.row(0),[loan])
  assert.deepEqual(a.row(1),[])
  assert.equal(a.shown[burning],0)
  assert.ok(Number.isFinite(g.field.points[loan].x))
})
