import {rolloutReference} from './preference-reference.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {validate} from '../src/ai/model.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {plan} from './ice-plan.mjs'
import {blocks,dir,play,read,save} from './ice-games.mjs'
import {stats,total} from './ice-stats.mjs'

assert(plan.folder!=='ice')
const priority=process.argv.includes('--priority')
const start=plan.train+(priority?2700000:1800000)
assert.equal(trainingSeed(start,600),start)
const load=path=>JSON.parse(gunzipSync(readFileSync(path)))
const A=priority?rolloutReference(plan.path).snapshots.at(-1):load(new URL('../docs/'+plan.folder+'/1000.json.gz',import.meta.url))
const P=load(join(dir,'preferences.json.gz')).at(-1)
function tasks(key,snapshot){
  const model=validate(snapshot.model)
  assert.equal(model.path,plan.path)
  assert.equal(model.generation,20)
  assert.equal(snapshot.nextSeed,plan.train+500)
  return blocks('hold-'+key,start,60,model)
}
const rollout=process.argv.includes('--rollout')
const reuse=rollout && !priority
const a=reuse?[]:tasks(priority?'ordinary':'A',A)
const p=tasks(priority?'priority':rollout?'R':'P',P)
await play([...a,...p])
function scores(list){
  return list.flatMap(t=>{
    const b=read(t.name)
    assert.equal(b.start,t.start)
    assert.equal(b.values.length,10)
    return b.values
  })
}
function archived(){
  const file=new URL('../docs/preferences/results.json',import.meta.url)
  const row=JSON.parse(readFileSync(file)).rounds.find(r=>r.learning.path===plan.path)
  assert.equal(row.start,start)
  assert.equal(row.A.length,600)
  return row.A
}
const base=reuse?archived():scores(a),paired=scores(p)
const result={...stats(paired,base),control:total(base)}
save('control',{start,...result,A:base,P:paired})
console.log(plan.path,result)
