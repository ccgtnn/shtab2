import test from 'node:test'
import assert from 'node:assert/strict'
import {rollouts,preference} from '../src/lab/rollouts.ts'
import {scheduled} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'
import {initial} from '../src/ai/model.ts'

function finish(it){
  let s=it.next()
  while(!s.done)s=it.next()
  return s.value
}
const pair=scheduled(1,321,2,1,true)
test('only a different final outcome ranks the two immediate afterstates',()=>{
  const x=[1],y=[2]
  assert.deepEqual(preference(x,y,0,1),{preferred:y,other:x})
  assert.deepEqual(preference(x,y,1,0),{preferred:x,other:y})
  assert.deepEqual(preference(x,y,.5,1),{preferred:y,other:x})
  assert.equal(preference(x,y,0,0),undefined)
  assert.equal(preference(x,y,1,1),undefined)
})

test('rollouts are bounded, repeatable and isolated from the original commands and labels',()=>{
  const source=finish(game(pair,[null,null],12)),copy=structuredClone(source)
  const run=g=>finish(rollouts(g,[null,null],12,pair.seat))
  const result=run(source)
  assert.ok(result.checked>0&&result.checked<=3)
  assert.deepEqual(source.record,copy.record)
  assert.deepEqual(source.samples.map(({pair,corrected,...s})=>s),copy.samples)
  assert.ok(source.samples.every(s=>!s.pair||s.seat===pair.seat))
  assert.equal(source.samples.filter(s=>s.pair).length,result.changed)
  assert.deepEqual(run(copy),result)
  assert.deepEqual(source.samples,copy.samples)
})

test('exhibitions and out-of-training seeds cannot produce outcome pairs',()=>{
  const peeks=[{percent:50,memory:true},{percent:0,memory:false}]
  for(const g of [finish(game(pair,[null,null],12,peeks)),finish(game({...pair,seed:1422000211},[null,null],12))]){
    assert.equal(finish(rollouts(g,[initial(),null],12)).checked,0)
    assert.ok(g.samples.every(s=>!s.pair))
  }
})

import {positionAt,restore} from '../src/lab/positions.ts'
import {observe} from '../src/ai/simulator.ts'
import {alternativesFor} from '../src/lab/decisions.ts'
import {features} from '../src/ai/model.ts'
import {winsExam} from '../src/lab/winsExam.ts'

test('a real lost deal produces a preferred alternative from the masked decision point',()=>{
  const p=scheduled(0,42200201,2,-1,true)
  const g=finish(game(p,[null,null],96))
  assert.notEqual(g.winner,p.seat)
  assert.deepEqual(finish(rollouts(g,[null,null],96,p.seat)),{checked:3,changed:1,improved:1})
  const i=g.samples.findIndex(s=>s.pair)
  const view=observe(restore(positionAt(g.record,i)))
  const fork=alternativesFor(view,g.record.moves[i])
  assert.deepEqual(g.samples[i].pair,{preferred:features(fork.other,'ice'),other:features(fork.chosen,'ice')})
  assert.equal(g.samples[i].y,0)
  assert.equal(g.samples[i].corrected,true)
})

test('an exam seed is excluded even with a complete sample array',()=>{
  const record={...winsExam[0].position,moves:[null]}
  const samples=[{seat:0,x:[],y:0}]
  assert.deepEqual(rollouts({record,samples},[null,null],12).next(),{done:true,value:{checked:0,changed:0,improved:0}})
})
