import test from 'node:test'
import assert from 'node:assert/strict'
import {cases} from '../src/lab/forcedCases.ts'
import {verifyWin} from '../src/lab/forcedJudge.ts'

// Hand indices are relative to the current hand. No reference enters the Worker.
const face=g=>g.arena.enemyHero,ally=g=>g.arena.row(0)[0],foe=g=>g.arena.row(1)[0]
const hit=g=>({kind:'attack',id:g.arena.row(0).find(id=>g.canAttack(id)),to:face(g)})
const cast=(i=0,target=face)=>g=>({kind:'cast',id:g.hand.cards[i].id,to:target(g)})
const summon=g=>({kind:'summon',id:g.hand.cards[0].id,to:-1,slot:0})
const free=()=>-1
const lines=[
  [[hit],[cast()]],
  [[hit],[cast()]],
  [[hit,hit],[cast(0,free),g=>({...hit(g),id:g.arena.ownHero})]],
  [[hit,cast()],[cast()]],
  [[hit],[cast(0,free),cast()]],

  [[cast(0,foe),hit],[hit]],
  [[cast(0,free),hit],[cast()]],
  [[cast(0,foe),hit],[hit]],
  [[cast(0,foe),hit],[hit]],
  [[cast(0,foe),cast(0,free),hit],[hit]],

  [[summon],[cast(0,free),hit,g=>({...hit(g),id:g.arena.ownHero})]],
  [[cast(0,free)],[cast(0,free),hit,hit]],
  [[summon],[cast(0,ally),cast(0,ally),hit]],
  [[summon],[cast(0,ally),hit,hit]],
  [[summon],[cast(),hit]]
]
test('three equal groups of unique new positions',()=>{
  assert.equal(new Set(cases.map(s=>s.title)).size,15)
  assert.deepEqual([...new Set(cases.map(s=>s.group))].map(group=>cases.filter(s=>s.group===group).length),[5,5,5])
})
for(const [i,s] of cases.entries())test('forced win and negative control · '+s.title,()=>{
  const result=verifyWin(s,(g,turn,k)=>lines[i][turn][k]?.(g))
  assert.ok(result.solved,JSON.stringify(result))
  assert.ok(result.replies>0)
  assert.equal(verifyWin(s,()=>undefined).solved,false)
})

test('a win against a pass fails when the opponent trades instead',()=>{
  const s={...cases[1],hand:[],mana:0}
  const result=verifyWin(s,(g,turn,k)=>!k&&g.arena.row(0).length?hit(g):undefined)
  assert.equal(result.replies,3)
  assert.equal(result.solved,false)
  assert.match(result.turns[1],/Отряд.*→ Отряд/)
})
test('both attackers may stop early or attack in either order',()=>{
  const result=verifyWin(cases[3],(g,turn,k)=>lines[3][turn][k]?.(g))
  // Pass, four single attacks, two face-face four mixed sequences and two hits on the ally (1 then 4).
  assert.equal(result.replies,12)
})

import {forcedExam} from '../src/lab/forcedExam.ts'
test('ordinary policy stays within both budgets and reports counterexamples',()=>{
  for(const budget of [96,512]){
    const results=[...forcedExam(budget)]
    assert.equal(results.length,15)
    for(const r of results){
      assert.ok(r.peak>0&&r.peak<=budget)
      assert.equal(r.turns.length,r.replies?3:1)
      if(!r.solved)assert.ok(r.turns[1])
    }
  }
})
