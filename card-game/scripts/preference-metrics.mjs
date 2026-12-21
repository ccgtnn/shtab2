import assert from 'node:assert/strict'
import {predict} from '../src/ai/model.ts'
import {brier,stats,total} from './ice-stats.mjs'

// Reuse the published control buffers. Store only extra pair labels by sample index.
export function split(samples){
  const labels=[]
  const plain=samples.map(({pair,corrected,...sample},i)=>{
    if(pair)labels.push(corrected===undefined?[i,pair]:[i,pair,corrected])
    return sample
  })
  return {plain,labels}
}
export function attach(plain,labels){
  const samples=plain.slice()
  for(const [i,pair,corrected] of labels){
    assert(samples[i] && !samples[i].pair)
    samples[i]={...samples[i],pair}
    if(corrected!==undefined)samples[i].corrected=corrected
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

// Descriptive only. These pairs were part of training, not the strength test.
export function trainingGaps(base,trained,labels){
  const gaps=model=>labels.map(([,p])=>predict(model,p.preferred)-predict(model,p.other))
  const a=gaps(base),r=gaps(trained)
  return {pairs:a.length,corrections:labels.filter(l=>l[2]).length,
    baseRight:a.filter(x=>x>0).length,trainedRight:r.filter(x=>x>0).length,
    increased:r.filter((x,i)=>x>a[i]).length,
    meanBonusShift:a.length?12*total(r.map((x,i)=>x-a[i]))/a.length:null}
}
