import test from 'node:test'
import assert from 'node:assert/strict'
import {trial,scales} from '../scripts/model-influence.mjs'
import {game} from '../src/lab/series.ts'
import {scheduled} from '../src/lab/schedule.ts'
import {initial,hidden} from '../src/ai/model.ts'

function reference(pair,model){
  const it=game(pair,[model,null],96)
  let step=it.next()
  while(!step.done)step=it.next()
  const {winner,record}=step.value
  return {score:winner<0?.5:Number(winner===pair.seat),moves:record.moves}
}

test('zero output never changes a command or consumes a different deal',()=>{
  const pair=scheduled(0,341,2,-1,true)
  const result=trial(pair,initial('ice'))
  assert.deepEqual(result.base,reference(pair,null))
  for(const run of result.runs){
    assert.deepEqual(run.moves,result.base.moves)
    assert.equal(run.changed,0)
    assert.equal(run.score,result.base.score)
  }
  assert.throws(()=>trial(pair,initial('mammoths')))
})
test('unit gain reproduces a full specialist game on the second seat',()=>{
  const pair=scheduled(1,346,2,-1,true)
  const m=initial('ice')
  m.w.fill(0)
  m.w[m.schema.indexOf('self.mana')*hidden]=4
  m.v[0]=8
  m.v[hidden]=-2
  const result=trial(pair,m),expected=reference(pair,m)
  const run=result.runs[scales.indexOf(1)]
  assert.ok(run.changed>0)
  assert.equal(run.score,expected.score)
  assert.deepEqual(run.moves,expected.moves)
  assert.ok(result.spreads.some(x=>x>0))
})
