import assert from 'node:assert/strict'
import {compare} from '../src/lab/selection.ts'
import {predict} from '../src/ai/model.ts'

export const total=values=>values.reduce((a,b)=>a+b,0)
export const brier=(model,samples)=>total(samples.map(({x,y})=>(predict(model,x)-y)**2))/samples.length

// Pair both seats, then resample deals within each deck and opponent.
export function stats(a,b,decks=1){
  assert(a.length>0 && a.length%30===0)
  const n=a.length/2
  const size=n/decks
  assert(Number.isInteger(decks) && decks>0 && size%15===0)
  const diff=a.map((v,i)=>v-b[i])
  const pairs=Array.from({length:n},(_,i)=>(diff[2*i]+diff[2*i+1])/2)
  const {better,worse,tied,margin}=compare(a,b)
  const p=Math.min(1,2*(better>=worse?compare(a,b):compare(b,a)).p)
  let seed=1622
  const draws=Array.from({length:10000},()=>{
    let sum=0
    for(let i=0;i<n;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      sum+=pairs[Math.floor(i/size)*size+i%15+15*Math.floor((size/15)*seed/2**32)]
    }
    return sum/n
  }).sort((x,y)=>x-y)
  return {points:total(a),gain:total(diff.filter(x=>x>0)),loss:-total(diff.filter(x=>x<0)),
    better,worse,tied,margin,p,interval:[draws[249],draws[9749]]}
}
