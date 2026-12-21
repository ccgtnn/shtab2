// Descriptive comparison on exactly the same new opponents, seeds and seats.
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {validate} from '../src/ai/model.ts'
import {plan} from './ice-plan.mjs'
import {play,blocks,read,save} from './ice-games.mjs'
import {stats} from './ice-stats.mjs'

assert.equal(plan.folder,'ice-repeat')
const path=new URL('../docs/ice/1000.json.gz',import.meta.url)
const original=validate(JSON.parse(gunzipSync(readFileSync(path))).model)
const {baseline,values}=read('confirmation')
const tasks=blocks('original',plan.confirm,60,original)
await play(tasks)
const prior=tasks.flatMap(({name,start})=>{
  const block=read(name)
  assert.equal(block.start,start)
  return block.values
})
const result={originalVsBase:stats(prior,baseline),repeatVsOriginal:stats(values,prior)}
console.log(result)
save('cross',{...result,prior})
