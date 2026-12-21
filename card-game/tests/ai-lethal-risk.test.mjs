import test from 'node:test'
import assert from 'node:assert/strict'
import {observe} from '../src/ai/simulator.ts'
import {incoming} from '../src/ai/defense.ts'
import {forecastRisk} from '../src/ai/spellRisk.ts'
import {chance} from '../src/ai/opponent.ts'
import {plan} from '../src/ai/tactics.ts'
import {scenarios,startScenario} from '../src/lab/strategyCases.ts'
import {examine} from '../src/lab/strategyExam.ts'
import {judge} from '../src/lab/strategyJudge.ts'

const boost=startScenario({hand:[138]}).hand.cards[0].card
const sharpen=startScenario({hand:[157]}).hand.cards[0].card
function risk(g,...spells){
  const v=observe(g),p=v.duel.rival
  const forecast=forecastRisk(v,{mana:p.maximum+1,profiles:[{weight:1,spells}]})
  return forecast(v,incoming(v))
}
function choice(g){return plan(observe(g),96).steps[0]}

test('survive all three missed replies under both search budgets',()=>{
  for(const budget of [96,512])for(const i of [10,12,14]){
    const r=examine(scenarios[i],budget)
    assert.ok(r.solved,r.title)
    assert.ok(r.peak<=budget)
  }
})

test('a boosted hero attacks once, even alone, paying separately for the power',()=>{
  const g=startScenario({rival:'growth',next:3,hp:5}),a=g.arena,p=g.duel.rival
  const partial=risk(g,boost)
  assert.ok(partial>0)
  p.maximum=4
  const lethal=risk(g,boost)
  assert.ok(lethal>partial)
  assert.equal(risk(g,{...boost,name:'Другая',cardId:'alternate'}),lethal)
  g.states.grant(a.ownHero,{armor:1})
  assert.ok(risk(g,boost)<lethal)
  g.states.grant(a.enemyHero,{freeze:true})
  assert.equal(risk(g,boost),0)
  const guard=startScenario({rival:'growth',next:5,hp:1,allies:[[0,1,{taunt:true}]]})
  assert.equal(risk(guard,boost),0)
})

test('sharpen needs an equipped weapon or enough mana to equip first',()=>{
  const g=startScenario({rival:'mirage',next:2,hp:3}),p=g.duel.rival
  assert.equal(risk(g,sharpen),0)
  p.maximum=2
  assert.ok(risk(g,sharpen)>0)
  p.maximum=0
  g.gear.equip(p.seat,{cardId:'test',attack:2,durability:1})
  assert.ok(risk(g,sharpen)>0)
  g.states.grant(g.arena.enemyHero,{freeze:true})
  assert.equal(risk(g,sharpen),0)
})

test('avoid a cheap lethal, still race when close to winning or the pair is spent',()=>{
  const s=scenarios[12],g=startScenario(s)
  assert.equal(choice(g).to,g.arena.row(1)[0])
  const race=startScenario({...s,target:6})
  assert.equal(choice(race).to,race.arena.enemyHero)
  const card=startScenario({hand:[42]}).hand.cards[0].card
  g.played.push({owner:g.arena.enemyHero,card})
  assert.equal(choice(g).to,g.arena.enemyHero)
  const win=startScenario({...s,target:4})
  assert.ok(plan(observe(win)).lethal)
})

test('lethal costs scale with opposing life, nonlethal attacks do not',()=>{
  const g=startScenario({rival:'growth',next:3,hp:4})
  const p=g.duel.rival,odds=chance(1,p.hand.cards.length,p.remaining)
  assert.ok(Math.abs(risk(g,boost)-30*odds)<1e-8)
  g.arena.hurtHero(g.arena.enemyHero,22)
  assert.ok(Math.abs(risk(g,boost)-12*odds)<1e-8)
  const safe=startScenario({rival:'growth',next:3,hp:10})
  const before=risk(safe,boost)
  safe.arena.hurtHero(safe.arena.enemyHero,22)
  assert.equal(risk(safe,boost),before)
})

test('engine confirms power plus attack spell and equip plus sharpen at exact mana',()=>{
  for(const [rival,id,hp,next] of [['growth',138,5,5],['mirage',157,3,3]]){
    const s={rival,hp,next,hidden:[id]}
    assert.equal(judge(startScenario(s),false,()=>{}),false)
    assert.equal(judge(startScenario({...s,next:next-1}),false,()=>{}),true)
    const guard=startScenario({...s,allies:[[0,1,{taunt:true}]]})
    assert.equal(judge(guard,false,()=>{}),true)
  }
})

test('different hands behind the same public board give identical defensive decisions',()=>{
  for(const [i,hidden] of [[10,[51]],[12,[44,27]],[14,[140]]]){
    const s=scenarios[i]
    const response=choice(startScenario(s))
    assert.deepEqual(choice(startScenario({...s,hidden})),response)
    assert.equal(judge(startScenario(s),false,()=>{}),false)
    assert.equal(judge(startScenario({...s,hidden}),false,()=>{}),true)
  }
})
