import test from 'node:test'
import assert from 'node:assert/strict'
import {newReview,reviewGame} from '../src/lab/review.ts'
import {recording,restore} from '../src/lab/positions.ts'
import {checkSolution} from '../src/lab/puzzles.ts'
import {game} from '../src/lab/series.ts'
import {scheduled} from '../src/lab/schedule.ts'
import {winsExam} from '../src/lab/winsExam.ts'
import {solutions} from './exam154.mjs'

function finish(it){
  let step
  do{step=it.next()}while(!step.done)
  return step.value
}

test('review recovers the missed banner combo, preserves the replay and attributes both seats',()=>{
  const {record}=finish(game(scheduled(0,102,-1,-1,false),[null,null],12))
  const source=structuredClone(record)
  const review=newReview('A','B',102,12)
  finish(reviewGame(review,record,0))
  finish(reviewGame(review,record,1))
  assert.deepEqual(record,source)
  assert.equal(review.games,2)
  assert.deepEqual(review.misses.map(m=>[m.game,m.turn,m.participant]),[[1,17,0],[2,17,1]])
  const m=structuredClone(review.misses[0])
  assert.equal(record.moves[m.position.moves.length].kind,'attack')
  assert.deepEqual(m.position.moves,record.moves.slice(0,m.position.moves.length))
  assert.equal(m.solution[0].kind,'summon')
  assert.equal(m.steps.length,5)
  assert.ok(checkSolution({position:m.position,goal:'win',set:'exam'},m.solution))
})

test('winning on the same turn is not a miss, passing instead is one miss even after several moves',()=>{
  const {position,id}=winsExam[0],line=solutions[id]
  const review=newReview('A','B',position.seed,96)
  const record=tail=>({...position,moves:[...position.moves,...tail]})
  finish(reviewGame(review,record(line),0))
  const turn=restore(position).duel.turn
  assert.ok(!review.misses.some(m=>m.turn===turn))
  finish(reviewGame(review,record([...line.slice(0,-1),null]),0))
  const found=review.misses.filter(m=>m.turn===turn)
  assert.equal(found.length,1)
  assert.equal(found[0].actual,'Конец хода')
  assert.equal(found[0].solution.length,1)
})

test('review skips decisions with an enemy secret and ignores an unfinished turn',()=>{
  const r=recording(101,'ice','ice')
  r.moves=[...Array(6).fill(null),{kind:'cast',id:4,to:-1},null]
  const g=restore(r)
  assert.equal(g.secrets.count(g.arena.enemyHero),1)
  r.moves.push(null)
  const report=newReview('A','B',101,12)
  finish(reviewGame(report,r,0))
  assert.equal(report.skipped,1)
  assert.equal(report.checked,8)
  const {position,id}=winsExam[0]
  const turn=restore(position).duel.turn
  finish(reviewGame(report,{...position,moves:[...position.moves,solutions[id][0]]},0))
  assert.ok(!report.misses.some(m=>m.turn===turn))
})
