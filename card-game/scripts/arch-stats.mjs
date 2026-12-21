import assert from 'node:assert/strict'
import {stats,total} from './ice-stats.mjs'

export function results(rounds,keys){
  assert.equal(rounds.length,2)
  assert.equal(keys.length,2)
  const scores=k=>rounds.flatMap(r=>{
    assert.equal(r[k].length,300)
    return r[k]
  })
  const points=Object.fromEntries(['T','A',...keys].map(k=>[k,rounds.map(r=>total(r[k]))]))
  const tests=keys.map(key=>({key,...stats(scores(key),scores('A'),2)})).sort((a,b)=>a.p-b.p)
  let adjusted=0
  for(const [i,t] of tests.entries()){
    adjusted=Math.max(adjusted,Math.min(1,(2-i)*t.p))
    t.adjusted=adjusted
    t.passes=adjusted<.05 && t.margin>0 && points[t.key].every((x,j)=>x>=points.A[j])
  }
  return {points,tests}
}
