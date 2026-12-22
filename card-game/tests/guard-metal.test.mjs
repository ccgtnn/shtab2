import test from 'node:test'
import assert from 'node:assert/strict'
import {guardMetal,guardSweep} from '../src/scene/creature/guard.ts'

test('taunt uses steel or gold only while active, suppression always hides the metal',()=>{
  for(const legend of [false,true]){
    assert.equal(guardMetal('active',legend),legend?'gold':'steel')
    for(const state of ['none','suppressed'])assert.equal(guardMetal(state,legend),undefined)
  }
})

test('the legendary reflection crosses once per cycle and rests between passes',()=>{
  assert.equal(guardSweep(.5),0)
  assert.ok(guardSweep(.1)<0&&guardSweep(.9)>0)
  assert.equal(guardSweep(1),undefined)
  assert.equal(guardSweep(3.99),undefined)
  assert.equal(guardSweep(4.5),guardSweep(.5))
})
