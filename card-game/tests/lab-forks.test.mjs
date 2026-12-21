import test from 'node:test'
import assert from 'node:assert/strict'
import {replaceOne,remainder} from '../scripts/influence-forks.mjs'
import {recording,restore,advance} from '../src/lab/positions.ts'
import {actions,observe} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

test('substitution preserves the prefix and replans the same turn under the original policy',()=>{
  const r=recording(1422000211,'genesis','ice')
  const g=restore(r)
  advance(g,null)
  r.moves.push(null)
  const view=observe(g)
  const move=actions(view).find(m=>m.kind==='summon'||m.kind==='cast')
  assert.ok(move)
  const before=structuredClone(r)
  const result=replaceOne(r,1,move)
  assert.deepEqual(r,before)
  assert.deepEqual(result.moves.slice(0,2),[null,move])
  advance(g,move)
  assert.deepEqual(result.moves[2],plan(observe(g),96,g.secrets.count(g.arena.enemyHero)>0).steps[0]??null)
  assert.throws(()=>replaceOne(r,0,move))
  assert.throws(()=>replaceOne(r,1,{kind:'attack',id:-1,to:-1}))
})

test('the comparison ends before passing, even if the next command is a pass',()=>{
  const r=recording(1422000211,'genesis','ice')
  r.moves.push(null,null)
  const snapshot=remainder(r,1)
  assert.deepEqual(snapshot.commands,[])
  assert.equal(snapshot.mana,1)
  assert.equal(snapshot.enemyLife,30)
})
