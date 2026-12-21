import {blocks,play,read,save} from './ice-games.mjs'
import {plan} from './ice-plan.mjs'
import {trainingSeed} from '../src/lab/training.ts'
import assert from 'node:assert/strict'

const final=process.argv.includes('--long'),stage=final?'final':'mini'
const seed=plan.train+(final?900000:800000),n=final?30:6
assert.equal(trainingSeed(seed,n*10),seed)
const keys=[...process.argv[3]]
assert(keys.includes('A') && keys.length===(final?3:4))
if(final)keys.push('T')
const tasks=keys.map(key=>{
  const model=key==='T'?null:read(key+'-'+(final?1000:150))
  return blocks(stage+key,seed,n,model)
})
await play(tasks.flat())
const scores=tasks.map(list=>list.flatMap(({name,start})=>{
  const block=read(name)
  assert.equal(start,block.start)
  return block.values
}))
save(stage,Object.fromEntries(keys.map((key,i)=>[key,scores[i]])))
