import test from 'node:test'
import assert from 'node:assert/strict'
import {observe} from '../src/ai/simulator.ts'
import {formation} from '../src/ai/combos.ts'
import {plan} from '../src/ai/tactics.ts'
import {scenarios,startScenario} from '../src/lab/strategyCases.ts'
import {examine} from '../src/lab/strategyExam.ts'

function setup(changes={}){
  return startScenario({rival:'sun',mana:2,hand:[46,47],allies:[[1,6]],target:9,...changes})
}
function score(g){
  const v=observe(g)
  return formation(v)?.(v)??0
}
test('solve both missed two-turn plans by replaying real actions at both budgets',()=>{
  for(const budget of [96,512])for(const i of [6,9]){
    const result=examine(scenarios[i],budget)
    assert.ok(result.solved,result.title)
    assert.ok(result.peak<=budget)
  }
})
test('price both casts, respect ward and discount damage before converting health',()=>{
  const full=score(setup())
  assert.ok(full>0)
  assert.ok(score(setup({mana:1}))<full)
  assert.equal(score(setup({allies:[[1,6,{ward:true}]]})),0)
  assert.ok(score(setup({foes:[[2,4]]}))<full)
  assert.equal(score(setup({foes:[[6,4]]})),0)
  assert.equal(score(setup({foes:[[6,4]],allies:[[1,6,{divine:true}]]})),full)
  assert.equal(score(setup({allies:[[1,4,{armor:2}]]})),score(setup({allies:[[1,4]]})))
  assert.ok(score(setup({allies:[[1,6,{burn:2}]]}))<full)
})
test('multiple swings reward a buff once, with no false victory behind guards or armor',()=>{
  const params={hand:[110],target:8,allies:[[2,4,{windfury:true}]]}
  const full=score(setup(params))
  assert.ok(full>score(setup({...params,allies:[[2,4]]})))
  assert.equal(score(setup({...params,hand:[110,110]})),full)
  const guard=setup({...params,foes:[[0,3,{taunt:true}]]})
  assert.ok(score(guard)<full)
  const g=setup(params)
  g.states.grant(g.arena.enemyHero,{armor:1})
  assert.ok(score(g)<full)
  assert.equal(plan(observe(g)).lethal,false)
})
test('choose the durable target over a doomed double attacker and keep defense first',()=>{
  const s=scenarios[9]
  const g=startScenario({...s,foes:[[3,2]]})
  assert.equal(plan(observe(g)).steps[0].id,g.hand.cards[1].id)
  const danger=setup({hp:4,foes:[[4,1]],allies:[[2,7]]})
  assert.equal(plan(observe(danger)).steps[0].to,danger.arena.row(1)[0])
  danger.arena.hurtHero(danger.arena.enemyHero,7)
  assert.ok(plan(observe(danger)).lethal)
})

test('different stats, reversed hand order and renamed recipes preserve the lethal setup',()=>{
  for(const [index,hp] of [[6,11],[9,8]]){
    const s=scenarios[index],better={...s.hand[0],...(index===6?{health:8}:{attack:2})}
    const g=startScenario({...s,target:hp,hand:[s.hand[1],better,...s.hand.slice(2)]})
    for(const item of g.hand.cards)if(item.card.kind==='spell'){
      g.hand.replace(item.id,{...item.card,name:'Проверка',cardId:'alternate-'+item.id})
    }
    const view=observe(g)
    view.random=()=>assert.fail('randomness')
    for(const p of view.duel.players)p.deckSnapshot=()=>assert.fail('pile order')
    assert.equal(plan(view).steps[0].id,g.hand.cards[1].id)
  }
})

test('future spell filters and actual individual prices exclude illegal targets',()=>{
  const g=setup({hand:[47]})
  const card=structuredClone(g.hand.cards[0].card)
  card.recipe.effects[0].steps[0].filter={side:'enemy',health:'any'}
  g.hand.replace(g.hand.cards[0].id,card)
  assert.equal(score(g),0)
  const h=setup({hand:[47]})
  const original=h.hand.cards[0].card
  h.hand.remove()
  h.hand.add(original,0,4)
  assert.equal(score(h),0)
})
