import assert from 'node:assert/strict'
import {predict} from '../src/ai/model.ts'
import {brier,stats,total} from './ice-stats.mjs'

// Reuse the published control buffers. Store only extra pair labels by sample index.
export function split(samples){
  const labels=[]
  const plain=samples.map(({pair,...sample},i)=>{
    if(pair)labels.push([i,pair])
    return sample
  })
  return {plain,labels}
}
export function attach(plain,labels){
  const samples=plain.slice()
  for(const [i,pair] of labels){
    assert(samples[i] && !samples[i].pair)
    samples[i]={...samples[i],pair}
  }
  return samples
}
export function measure(model,samples){
  const pairs=samples.flatMap(s=>s.pair?[s.pair]:[])
  const right=total(pairs.map(p=>(1+Math.sign(predict(model,p.preferred)-predict(model,p.other)))/2))
  return {brier:brier(model,samples),right,pairs:pairs.length}
}
export function verdict(rounds){
  assert.equal(rounds.length,2)
  const scores=k=>rounds.flatMap(r=>{
    assert.equal(r[k].length,600)
    return r[k]
  })
  const A=scores('A'),P=scores('P'),test=stats(P,A,2)
  const passes=test.margin>0 && test.p<.05 && rounds.every(r=>total(r.P)>=total(r.A))
  return {...test,control:total(A),passes}
}
