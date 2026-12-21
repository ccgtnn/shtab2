import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,predict,schema,validate,hidden} from '../src/ai/model.ts'
import {train,priorityReport} from '../src/lab/train.ts'

const vector=v=>schema.map((_,i)=>i===1?v:0)
const pair={preferred:vector(.8),other:vector(.1)}
const gap=m=>predict(m,pair.preferred)-predict(m,pair.other)
function examples(n,corrected){
  const samples=Array.from({length:n},()=>({x:vector(0),y:.5}))
  samples[0]={...samples[0],pair,corrected}
  return samples
}

test('priority boosts rare corrections more than confirmations, leaving short forecasts unchanged',async()=>{
  const parent=initial('ice'),short=examples(128),saved=structuredClone(parent)
  const base=await train(parent,short)
  assert.deepEqual(await train(parent,short,true),base)
  assert.deepEqual(await train(parent,examples(128,true)),base)
  const kept=await train(parent,examples(128,false),true)
  const corrected=await train(parent,examples(128,true),true)
  assert.ok(gap(corrected)>gap(kept)&&gap(kept)>gap(base))
  assert.deepEqual(parent,saved)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(corrected))),corrected)
  assert.equal(corrected.generation,1)
})
test('extra weight is bounded per example and independent of the number of unrelated positions',async()=>{
  const parent=initial()
  const small=await train(parent,examples(128,true),true)
  const full=await train(parent,examples(4096,true),true)
  assert.ok(Math.abs(gap(small)-gap(full))<1e-5)
  const plain=examples(16,true).slice(1)
  assert.deepEqual(await train(parent,plain,true),await train(parent,plain))
})
test('a confident choice falls back to ordinary weight and ties are not counted as learned',async()=>{
  const m=initial('ice'),samples=examples(128,true)
  const warm=structuredClone(m)
  warm.w.fill(0)
  warm.w[hidden]=1
  warm.v[0]=1
  assert.deepEqual(await train(warm,samples,true),await train(warm,samples))
  assert.deepEqual(priorityReport(m,warm,samples),{before:0,after:1,corrections:1})
  assert.deepEqual(priorityReport(m,warm,examples(128)),{before:0,after:0,corrections:0})
})
