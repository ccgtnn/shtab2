// Read both specialists' complete JSONL output, in any order.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {compare} from '../src/lab/selection.ts'
import {scales} from './model-influence.mjs'

const rows=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
const sum=xs=>xs.reduce((a,b)=>a+b,0)
function report(games){
  const spans=games.flatMap(r=>r.spreads).sort((a,b)=>a-b)
  assert(spans.length&&spans.every(x=>Number.isFinite(x)&&x>=0))
  const quantile=q=>spans[Math.ceil(spans.length*q)-1]
  const baseline=games.map(r=>r.base.score)
  const standard=games.map(r=>r.runs[0].score)
  function pairs(scores,ref){
    const {better,worse,tied,p}=compare(scores,ref)
    return {better,worse,tied,p:Math.min(1,2*(better>=worse?p:compare(ref,scores).p))}
  }
  return {choices:spans.length,median:quantile(.5),p95:quantile(.95),max:spans.at(-1),
    lethal:sum(games.map(g=>g.lethals)),baseline:sum(baseline),
    runs:scales.map((scale,i)=>{
      const runs=games.map(r=>r.runs[i])
      assert(runs.every(r=>r.scale===scale))
      const scores=runs.map(r=>r.score)
      return {scale,changed:sum(runs.map(r=>r.changed)),games:runs.filter(r=>r.changed).length,
        missed:sum(runs.map(r=>r.missed)),found:sum(runs.map(r=>r.found)),
        wins:sum(scores),draws:scores.filter(x=>x===.5).length,
        gained:scores.filter((s,j)=>s>baseline[j]).length,lost:scores.filter((s,j)=>s<baseline[j]).length,
        vsBase:pairs(scores,baseline),vsStandard:pairs(scores,standard)}
    })}
}
assert.equal(rows.length,120)
const combined=[]
for(const path of ['ice','mammoths']){
  const index=profiles.findIndex(p=>p.id===path)
  const games=rows.filter(({pair:p})=>(p.seat?p.second:p.first)===index)
    .sort((a,b)=>a.pair.seed-b.pair.seed||a.pair.seat-b.pair.seat)
  assert.equal(games.length,60)
  games.forEach((g,i)=>assert.deepEqual(g.pair,scheduled(i,1422000010+100*index,index,-1,true)))
  console.log(path,JSON.stringify(report(games)))
  combined.push(...games)
}
console.log('total',JSON.stringify(report(combined)))
