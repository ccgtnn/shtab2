import {results} from '../scripts/arch-stats.mjs'
import {run} from '../scripts/specialist-games.mjs'
import {profiles} from '../src/lab/schedule.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,predict,schema} from '../src/ai/model.ts'
import {train} from '../src/lab/train.ts'
import {create,probability,shapes,researchScore} from '../scripts/arch-model.mjs'
import {fit} from '../scripts/arch-fit.mjs'

const samples=Array.from({length:16},(_,i)=>({
  x:schema.map((_,j)=>((i+j)%5)/5),y:Number(i%3===0)
}))
test('architecture control matches the production network and gradient exactly',async()=>{
  const base=await train(initial('ice'),samples)
  const a=await fit(create('A','ice'),samples)
  assert.deepEqual(a.weights,[base.w])
  assert.deepEqual(a.v,base.v)
  for(const {x} of samples)assert.equal(probability(a,x),predict(base,x))
})
test('training updates every hidden layer without changing the parent',async()=>{
  for(const key of Object.keys(shapes)){
    const parent=create(key,'mammoths')
    const child=await fit(parent,samples)
    assert.equal(probability(parent,samples[0].x),.5)
    child.weights.forEach((w,i)=>assert.notDeepEqual(w,parent.weights[i]))
    assert(probability(child,samples[0].x)<.5)
  }
})

test('Holm correction and separate deck strata protect architecture selection',()=>{
  const base=Array(300).fill(0)
  const win=Array(300).fill(1)
  const r={T:base,A:base,B:win,C:base}
  const {tests}=results([r,{...r,B:base}],['C','B'])
  assert.equal(tests[0].key,'B')
  assert.deepEqual(tests[0].interval,[.5,.5])
  assert.equal(tests[0].adjusted,2*tests[0].p)
  assert.equal(tests[0].passes,true)
  assert.equal(tests[1].passes,false)
  const loss=base.slice()
  loss[0]=1
  assert.equal(results([r,{...r,A:loss,B:base}],['B','C']).tests[0].passes,false)
})

test('the research control reproduces production commands from both seats',async()=>{
  const a=await fit(create('A','ice'),samples)
  const model={...initial('ice'),w:a.weights[0],v:a.v}
  const index=profiles.findIndex(p=>p.id==='ice')
  const control=run(index,54000001,2,model)
  const score=researchScore(a,'ice')
  const trial=run(index,54000001,2,null,undefined,true,undefined,score)
  assert.deepEqual(trial.lines,control.lines)
  assert.throws(()=>researchScore(a,'mammoths'))
})
