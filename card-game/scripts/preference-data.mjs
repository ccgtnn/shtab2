import assert from 'node:assert/strict'
import {plan} from './ice-plan.mjs'
import {play,blocks} from './ice-games.mjs'
import {trainingSeed} from '../src/lab/training.ts'

assert(plan.folder!=='ice')
const probe=plan.train+1700000
assert.equal(trainingSeed(probe,60),probe)
const games=blocks('paired',plan.train,100,null,true)
const compare=process.argv.includes('--rollout')?'rollout':'own'
await play([...games.map(t=>({...t,compare})),...blocks('judge',probe,6,null,true).map(t=>({...t,compare:'own'}))])
