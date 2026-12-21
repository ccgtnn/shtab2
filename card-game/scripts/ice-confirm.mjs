import {plan} from './ice-plan.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {validate} from '../src/ai/model.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {play,blocks,read,save} from './ice-games.mjs'
import {stats,total} from './ice-stats.mjs'
import assert from 'node:assert/strict'

const path=new URL('../docs/'+plan.folder+'/1000.json.gz',import.meta.url)
const snapshot=JSON.parse(gunzipSync(readFileSync(path)))
assert.equal(snapshot.nextSeed,plan.train+500)
const model=validate(snapshot.model)
assert.equal(model.generation,20)
assert.equal(model.path,plan.path)
const start=plan.confirm
assert.equal(trainingSeed(start,600),start)
const base=blocks('fresh-base',start,60)
const test=blocks('fresh-model',start,60,model)
await play([...base,...test])
function scores(tasks){
  return tasks.flatMap(t=>{
    const block=read(t.name)
    assert.equal(block.start,t.start)
    return block.values
  })
}
const baseline=scores(base),values=scores(test)
assert.equal(values.length,600)
const result={base:total(baseline),...stats(values,baseline)}
console.log(result)
save('confirmation',{...result,baseline,values})
