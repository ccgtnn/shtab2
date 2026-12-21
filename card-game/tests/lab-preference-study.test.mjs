import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,schema} from '../src/ai/model.ts'
import {measure,attach,split,verdict} from '../scripts/preference-metrics.mjs'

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
