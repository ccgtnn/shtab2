import {trainingSeed} from '../src/lab/training.ts'
import {plan} from './ice-plan.mjs'
import {play,blocks} from './ice-games.mjs'
import assert from 'node:assert/strict'

assert(plan.folder!=='ice')
const start=plan.train+700000
assert.equal(trainingSeed(start,60),start)
const train=blocks('train',plan.train,100,null,true)
const probe=blocks('probe',start,6,null,true).map(t=>({...t,compare:'own'}))
await play(process.argv.includes('--long')?train:[...train.slice(0,15),...probe])
