import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,schema} from '../src/ai/model.ts'
import {measure,attach,split,verdict,trainingGaps} from '../scripts/preference-metrics.mjs'

const x=schema.map(()=>0),pair={preferred:x,other:[1,...x.slice(1)]}
const samples=[{seat:0,x,y:1},{seat:1,x,y:0,pair}]
test('preference snapshots restore exact labels without changing the control',()=>{
  const {plain,labels}=split(samples)
  assert.deepEqual(plain,[samples[0],{seat:1,x,y:0}])
  assert.deepEqual(attach(plain,labels),samples)
  assert.equal(plain[1].pair,undefined)
  assert.throws(()=>attach(plain,[[2,pair]]))
})
test('tied network predictions count for half a preference',()=>{
  assert.deepEqual(measure(initial('ice'),samples),{brier:.25,right:.5,pairs:1})
})
test('a pooled advantage cannot mask losing a deck',()=>{
  const zero=Array(600).fill(0),win=Array(600).fill(1),single=zero.slice()
  single[0]=1
  const up={A:zero,P:win}
  assert.equal(verdict([up,{A:single,P:zero}]).passes,false)
  assert.equal(verdict([up,{A:zero,P:zero}]).passes,true)
  assert.equal(verdict([{A:zero,P:zero},{A:zero,P:zero}]).passes,false)
})

test('rollout labels distinguish corrections and confirmations, including false',()=>{
  const marked=[true,false].map(corrected=>({...samples[1],corrected}))
  const {plain,labels}=split(marked)
  assert.deepEqual(labels,[[0,pair,true],[1,pair,false]])
  assert.deepEqual(plain,[plain[0],plain[0]])
  assert(!('corrected' in plain[0]))
  assert.deepEqual(attach(plain,labels),marked)
  assert.deepEqual(split(samples).labels,[[1,pair]])
})

test('rollout diagnostic uses signed differences and strict preferences',()=>{
  const base=initial('ice'),trained=initial('ice')
  trained.v[0]=1
  trained.w[0]=-1
  const r=trainingGaps(base,trained,[[0,pair,true]])
  assert.equal(r.baseRight,0)
  assert.equal(r.trainedRight,1)
  assert.equal(r.increased,1)
  assert(r.meanBonusShift>0)
  assert.equal(trainingGaps(base,trained,[]).meanBonusShift,null)
})

test('ordinary rollout references retain the correct profile, labels and corrections',async()=>{
  const {rolloutReference}=await import('../scripts/preference-reference.mjs')
  for(const path of ['ice','mammoths']){
    const {learning,snapshots}=rolloutReference(path)
    assert.equal(learning.forks.length,1000)
    for(const [i,s] of snapshots.entries()){
      assert.equal(s.model.path,path)
      assert.equal(s.labels.length,learning.curve[i].inBuffer)
      assert.equal(s.labels.filter(l=>l[2]).length,learning.curve[i].gaps.corrections)
    }
  }
})
