import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {layout,observe,settle,execute} from '../src/ai/simulator.ts'
import {incoming,exposed} from '../src/ai/defense.ts'
import {plan} from '../src/ai/tactics.ts'

const unit=(attack,health)=>({kind:'creature',cost:8,attack,health,name:'Отряд',art:'06',description:''})
function setup(faction='legions'){
  const g=new Match([],100,[]),deck=Array(30).fill(unit(1,1))
  g.startDuel(deck,deck,()=>.999,[faction,'legions'])
  assert.ok(g.turn())
  g.hand.setMana(0)
  layout(g)
  return g
}
function danger(){
  const g=setup(),a=g.arena
  const enemy=placeCreated(g,unit(5,2),false)
  const own=a.insert(unit(10,5),0,true)
  a.hurtHero(a.ownHero,25)
  layout(g)
  return {g,a,enemy,own}
}

test('trade a valuable attacker to avoid visible defeat, unless we can win now',()=>{
  const {g,a,enemy,own}=danger()
  const view=observe(g)
  assert.ok(exposed(view))
  const line=plan(view,96)
  assert.deepEqual(line.steps[0],{kind:'attack',id:own,to:enemy})
  assert.ok(line.visited<=96)
  assert.ok(execute(view,line.steps[0],layout(view))&&settle(view,line.steps[0]))
  assert.equal(exposed(view),false)
  assert.ok(view.turn()&&settle(view))
  assert.equal(plan(observe(view)).lethal,false)
  a.hurtHero(a.enemyHero,20)
  const win=plan(observe(g),96)
  assert.equal(win.lethal,true)
  assert.equal(win.steps[0].to,a.enemyHero)
})

test('armor changes the survival threshold, temporary immunity ends before the reply',()=>{
  const {g,a}=danger()
  g.states.grant(a.ownHero,{barrier:true})
  assert.ok(exposed(observe(g)))
  g.states.grant(a.ownHero,{armor:1})
  assert.equal(exposed(observe(g)),false)
  assert.equal(plan(observe(g)).steps[0].to,a.enemyHero)
})

test('taunt forces whole attacks, cloak disables it, shields and poison alter the trade',()=>{
  const g=setup()
  const guard=placeCreated(g,unit(0,5),true)
  g.states.grant(guard,{taunt:true})
  const small=placeCreated(g,unit(2,2),false)
  placeCreated(g,unit(4,4),false)
  placeCreated(g,unit(7,7),false)
  assert.equal(incoming(observe(g)),7)
  g.states.grant(guard,{cloak:true})
  assert.equal(incoming(observe(g)),13)
  g.states.grant(guard,{cloak:false,divine:true})
  assert.equal(incoming(observe(g)),4)
  g.states.grant(guard,{divine:false})
  g.states.grant(small,{poison:true})
  assert.equal(incoming(observe(g)),11)
})

test('next attack counts reflect freeze, skip, windfury, burn and expired buffs',()=>{
  const g=setup(),id=placeCreated(g,unit(3,3),false)
  g.states.grant(id,{windfury:true,turnAttack:8})
  assert.equal(incoming(observe(g)),6)
  g.states.grant(id,{skipAttack:true})
  assert.equal(incoming(observe(g)),3)
  g.states.grant(id,{freeze:true})
  assert.equal(incoming(observe(g)),0)
  g.states.grant(id,{freeze:false,burn:3})
  assert.equal(incoming(observe(g)),0)
  g.states.grant(id,{divine:true})
  assert.equal(incoming(observe(g)),3)
})

test('next mana unlocks damage powers, frozen heroes cannot attack, equipping replaces a weapon',()=>{
  for(const [faction,expected,frozen] of [['college',4,1],['flawless',5,2],['mirage',3,0],['growth',4,0]]){
    const g=setup(faction),r=g.duel.rival
    r.maximum=0
    g.gear.equip(r.seat,{cardId:'test',attack:3,durability:1})
    assert.equal(incoming(observe(g)),3)
    r.maximum=1
    r.powerUsed=true
    assert.equal(incoming(observe(g)),expected)
    g.states.grant(g.arena.enemyHero,{freeze:true})
    assert.equal(incoming(observe(g)),frozen)
  }
})

test('return borrowed units and expire next-start buffs without changing the source',()=>{
  const g=setup(),a=g.arena,id=placeCreated(g,unit(5,4),false)
  g.states.modify([id],{action:'groupStats',target:'allUnits',attack:3,health:0,duration:'nextStart'},a.enemyHero)
  assert.ok(a.takeControl(id,0,true,true))
  const view=observe(g)
  view.random=()=>assert.fail('live RNG')
  for(const p of view.duel.players)p.deckSnapshot=()=>assert.fail('private deck')
  assert.equal(incoming(view),5)
  assert.ok(view.arena.friendly(id))
  assert.equal(view.arena.power(id),8)
})

test('a rival who dies on the public fatigue draw or burn tick cannot strike',()=>{
  const {g,a}=danger()
  a.hurtHero(a.enemyHero,29)
  g.duel.rival.maskPile(0,unit(1,1))
  assert.equal(incoming(observe(g)),0)
  g.states.grant(a.enemyHero,{armor:1})
  assert.equal(incoming(observe(g)),5)
  g.states.grant(a.enemyHero,{burn:1})
  assert.equal(incoming(observe(g)),0)
})
