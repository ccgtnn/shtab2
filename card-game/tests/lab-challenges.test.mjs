import test from 'node:test'
import assert from 'node:assert/strict'
import {challenges} from '../src/lab/challenges.ts'
import {beginPuzzle,checkSolution} from '../src/lab/puzzles.ts'
const attack=(id,to)=>({kind:'attack',id,to})
const cast=(id,to)=>({kind:'cast',id,to})
const answers=[
  [cast(11,-1)],
  [cast(4,-1),attack(16,19)],
  [attack(19,14),attack(21,14),attack(23,14),cast(8,14)]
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
