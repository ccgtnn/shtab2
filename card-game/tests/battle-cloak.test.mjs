import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,variants,validActionFx} from '../src/domain/actionFx.ts'
import {choices} from '../src/creatures/settings.ts'
import {veilPhase} from '../src/scene/creature/veil.ts'

test('workshop cloak settings are local to each layer, including explicit zero',()=>{
  assert.deepEqual(variants.cloak,choices.cloakStyle)
  for(const variant of Object.keys(choices.cloakStyle)){
    const fx={...preset('cloak'),variant,cloakPower:0,cloakSpeed:200,transparency:100}
    assert.ok(validActionFx({...fx,extra:{at:'impact',effect:{...fx,cloakSpeed:0}}}))
    for(const patch of [{variant:'E'},{transparency:-1},{cloakSpeed:201},{cloakPower:101},{cloakPower:1.5},{barrierSpeed:0}]){
      assert.ok(!validActionFx({...preset('heal'),extra:{at:'start',effect:{...fx,...patch}}}))
    }
  }
  assert.ok(!validActionFx({...preset('heal'),transparency:0}))
})
test('losing cloak fades once even with static fog, without a second reveal',()=>{
  const s={cloak:false,cloakSpeed:0},demo={start:5,action:'remove'}
  assert.equal(veilPhase(s,demo,5).level,1)
  assert.equal(veilPhase(s,demo,5.25).level,.5)
  for(const t of [5.5,6,7])assert.deepEqual(veilPhase(s,demo,t),{level:0,running:false})
})

import {cloakActionLevel} from '../src/scene/creature/veil.ts'
test('action uses layer contact and ends inside the common 400 ms tail',()=>{
  for(const ms of [250,700,1800]){
    assert.deepEqual([0,ms/4,ms,ms+300,ms+400].map(t=>cloakActionLevel(ms,t)),[0,.5,1,.5,0])
  }
})
test('reapplying during the fade starts at the current opacity',()=>{
  const s={cloak:true,cloakSpeed:0},demo={start:10,action:'apply',from:.4}
  assert.equal(veilPhase(s,demo,10).level,.4)
  assert.equal(veilPhase(s,demo,10.25).level,.7)
  assert.equal(veilPhase(s,demo,10.5).level,1)
})
