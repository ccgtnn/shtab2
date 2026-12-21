// Input: combined JSON lines from specialist-audit.mjs.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {profiles} from '../src/lab/schedule.ts'

const rows=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
assert.deepEqual(rows.map(r=>r.id).sort(),profiles.map(p=>p.id).sort())
const games=rows.flatMap(({turns})=>Array.from({length:30},(_,i)=>{
  const own=turns.filter(t=>t.i===i)
  assert(own.length&&own.every(t=>t.y===own[0].y))
  return own
}))
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
// Give each game equal weight within a phase. Compare on the same games.
for(const [low,high] of [[1,4],[5,10],[11,240],[1,240]]){
  const batch=games.map(g=>g.filter(t=>t.turn>=low&&t.turn<=high)).filter(g=>g.length)
  const score=fn=>mean(batch.map(g=>mean(g.map(fn))))
  const brier=prediction=>score(t=>(prediction(t)-t.y)**2)
  console.log(low,high,batch.length,'constant',brier(()=>.5))
  for(const j of [0,1,2]){
    const initial=g=>g[0].p[j]
    const error=mean(games.map(g=>{
      const phase=g.filter(t=>t.turn>=low&&t.turn<=high)
      return phase.length?mean(phase.map(t=>(initial(g)-t.y)**2)):null
    }).filter(x=>x!==null))
    console.log(j+1,{brier:brier(t=>t.p[j]),opening:error})
  }
}

// How much does a forecast move from its own starting value?
for(const j of [0,1,2]){
  const shift=games.map(g=>Math.abs(g.at(-1).p[j]-g[0].p[j]))
  const last=games.map(g=>g.at(-1))
  console.log(j+1,{meanAbsoluteShift:mean(shift),
    finalError:mean(last.map(t=>(t.p[j]-t.y)**2)),
    lastOnWin:mean(last.filter(t=>t.y===1).map(t=>t.p[j])),
    lastOnLoss:mean(last.filter(t=>t.y===0).map(t=>t.p[j]))})
}
