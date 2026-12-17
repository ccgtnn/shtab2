import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,loadProfile} from '../src/creatures/settings.ts'
import {combatPlan,deathProgress} from '../src/creatures/combat.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'

test('eight temporary scenarios leave the profile and base health unchanged',()=>{
  const s=defaults()
  for(const [reaction,result] of Object.entries({
    damage:[9,12,0,3],absorb:[12,12,2,3],break:[12,12,0,3],pierce:[8,12,0,3],
    heal:[12,12,4,3],boost:[19,19,4,3],guard:[12,12,11,3],buff:[12,12,4,10]
  })){
    const {before,after}=combatPlan({...s,reaction},0)
    if(reaction==='heal')assert.equal(before.hp,5)
    assert.deepEqual([after.hp,after.maxHP,after.armor,after.attack],result)
    assert.equal(after.baseHP,12)
  }
  assert.deepEqual(s,defaults())
})
test('healing stops at max, damage is nonlethal and repeated samples are silent',()=>{
  const s=defaults()
  const {track,after}=combatPlan({...s,hp:2,reaction:'damage',armor:0},0)
  assert.equal(after.hp,1)
  assert.equal(track.sample(.3,false).sound,'hit')
  assert.equal(track.sample(.4,false).sound,undefined)
  assert.equal(combatPlan({...s,hp:10,reaction:'heal'},0).after.hp,12)
})
test('comparison picks a style without writing transient stats',()=>{
  const s=defaults()
  assert.deepEqual(comparison('combat',s,false).map(x=>selection('combat',x.s)),['A','B','C'].map(hitStyle=>({hitStyle})))
  const saved={...s,reaction:'buff',amount:12,breakVoice:'B'}
  assert.deepEqual(loadProfile(JSON.stringify({settings:saved})).settings,saved)
})
test('desktop absorption stages armor without changing the exported profile',()=>{
  const s=defaults()
  const {before,after}=combatPlan(s,0)
  assert.deepEqual([s.reaction,s.amount,before.armor,after.armor,s.armor,after.hp],['absorb',7,9,2,4,12])
  assert.equal(defaults('phone').reaction,'damage')
  assert.equal(loadProfile('{"settings":{"reaction":"heal"}}').settings.reaction,'heal')
})

test('lethal preview consumes armor, reaches zero once and restores on loop',()=>{
  for(const armor of [0,4,999]){
    const s=Object.freeze({...defaults(),reaction:'lethal',armor})
    const {track,after}=combatPlan(s,0)
    assert.equal(track.plan.amount,armor+s.hp)
    assert.deepEqual([after.hp,after.armor,after.baseHP],[0,0,s.baseHP])
    assert.equal(track.sample(0,true).stats.hp,s.hp)
    const impact=track.sample(.25,true)
    assert.equal(impact.sound,armor?'pierce':'hit')
    assert.equal(impact.stats.hp,0)
    assert.ok(deathProgress(impact.age)<0)
    assert.equal(track.sample(.4,true).contact,false)
    assert.equal(deathProgress(track.sample(1.3,true).age),1)
    assert.equal(track.sample(1.61,true).stats.armor,armor)
    assert.ok(track.sample(1.9,true).contact)
  }
})
test('lethal comparison selects only the finish and persists separately from hit style',()=>{
  const s={...defaults(),reaction:'lethal',hitStyle:'B'}
  const picks=comparison('combat',s,false).map(x=>selection('combat',x.s))
  assert.deepEqual(picks,['A','B','C'].map(deathStyle=>({deathStyle})))
  const saved={...s,...picks[2]}
  assert.deepEqual(loadProfile(JSON.stringify({settings:saved})).settings,saved)
})
