import {plan} from '../src/ai/tactics.ts'
import {observe} from '../src/ai/simulator.ts'
import {restore} from '../src/lab/positions.ts'
import {solutions} from './exam154.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {challenges,independent} from '../src/lab/challenges.ts'
import {beginPuzzle,checkSolution,trainingSet,attempt} from '../src/lab/puzzles.ts'
const attack=(id,to)=>({kind:'attack',id,to})
const cast=(id,to)=>({kind:'cast',id,to})
const answers=[
  [cast(11,-1)],
  [cast(4,-1),attack(16,19)],
  [attack(19,14),attack(21,14),attack(23,14),cast(8,14)],
  [cast(7,-1),cast(1,18),{kind:'power',to:17}],
  [{kind:'summon',id:5,to:-1,slot:4},cast(3,-1),...[16,17,18,19,20].map(id=>attack(id,14))],
  [cast(7,17),{kind:'summon',id:1,to:17,slot:1},cast(6,14)],
  [cast(6,16),cast(10,-1)],
  ...independent.map(p=>solutions[p.id])
]
for(const [index,p] of challenges.entries()){
  test(p.title+' accepts a full solution, locks the result and resets',()=>{
    const moves=answers[index],run=beginPuzzle(p)
    assert.equal(checkSolution(p,moves),true)
    assert.equal(checkSolution(p,moves.slice(0,-1)),false)
    assert.throws(()=>run.play(null))
    for(const move of moves)run.play(move)
    assert.equal(run.solved(),true)
    assert.throws(()=>run.play(moves[0]))
    assert.equal(beginPuzzle(p).solved(),false)
  })
}
test('Alternate order and early finish',()=>{
  const run=beginPuzzle(challenges[2])
  run.finish()
  assert.throws(()=>run.play(answers[2][0]))
  assert.equal(checkSolution(challenges[2],answers[2].toReversed()),true)
})

test('Exam deals are separate and tactic attempts replay independently',()=>{
  assert.equal(challenges.length,answers.length)
  assert.equal(new Set(challenges.map(p=>p.id)).size,challenges.length)
  assert.deepEqual(trainingSet(challenges),challenges.slice(0,3))
  for(const p of challenges){
    const result=attempt(p)
    assert.ok(result.solved,p.title)
    assert.equal(checkSolution(p,result.moves),true)
  }
})

test('Independent set contains ten new deals split equally by objective',()=>{
  const deals=challenges.map(({position:p})=>JSON.stringify([p.seed,...p.decks]))
  assert.equal(new Set(deals).size,deals.length)
  assert.equal(independent.length,10)
  for(const goal of ['win','clear']){
    assert.equal(independent.filter(p=>p.set==='exam'&&p.goal===goal).length,5)
  }
})

test('battle finds complete winning lines from observation alone at the PvE budget',()=>{
  for(const p of challenges.filter(p=>p.goal==='win')){
    const g=restore(p.position)
    const line=plan(observe(g),96,g.secrets.count(g.arena.enemyHero)>0)
    assert.ok(line.visited<=96)
    assert.ok(line.lethal,p.title)
    assert.ok(checkSolution(p,line.steps),p.title)
    assert.ok(attempt(p,96,'battle').solved,p.title)
  }
})
