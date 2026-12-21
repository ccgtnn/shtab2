import {icePlan} from '../scripts/ice-plan.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {stats} from '../scripts/ice-stats.mjs'

test('ice study counts a reversed pair as one tie, and either direction symmetrically',()=>{
  const a=Array(300).fill(0),b=a.slice()
  a[0]=1
  b[1]=1
  assert.equal(stats(a,b).p,1)
  a.fill(1,2,14)
  const result=stats(a,b)
  assert.equal(result.better,6)
  assert.equal(result.tied,144)
  assert.equal(result.p,2/64)
  assert.equal(stats(b,a).p,result.p)
  assert.equal(result.margin,.04)
})

test('ice bootstrap preserves opponents and half scores',()=>{
  const a=Array.from({length:300},(_,i)=>i%30<2?.5:0)
  const result=stats(a,Array(300).fill(0))
  assert.deepEqual(result.interval,[1/30,1/30])
  assert.throws(()=>stats([],[]))
})

test('independent 600 starts include the second half of each opponent stratum',()=>{
  const a=Array(600).fill(0),b=a.slice()
  a.fill(1,300)
  const result=stats(a,b)
  assert.equal(result.better,150)
  assert.equal(result.margin,.5)
  assert(result.interval[0]<.5 && result.interval[1]>.5)
})

test('ice replication keeps the rotation but shares no seeds or weights',()=>{
  const first=icePlan(false),second=icePlan(true)
  assert.notEqual(first.folder,second.folder)
  const used=new Set()
  for(const [key,n] of [['train',500],['curve',150],['confirm',300]]){
    assert.equal(first[key]%15,second[key]%15)
    for(const p of [first,second])for(let i=0;i<n;i++)used.add(p[key]+i)
  }
  assert.equal(used.size,1900)
})
