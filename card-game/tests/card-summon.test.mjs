import test from 'node:test'
import assert from 'node:assert/strict'
import {editedCard,duplicate,readEdits} from '../src/domain/edits.ts'
import {summonPlan,cues} from '../src/animation/cardSummon.ts'
const read=cards=>readEdits(JSON.stringify({version:1,cards}))
test('summon survives import, duplication and editing without sharing profiles',()=>{
  const summon={visual:'D',sound:'M'}
  const edits=read({eyra:{summon}})
  const copy=duplicate('eyra',edits)
  assert.deepEqual(copy.summon,summon)
  copy.summon.sound='off'
  assert.deepEqual(editedCard('eyra',edits).profile.summon,summon)
  for(const bad of [null,[],{visual:'X'},{sound:1},{volume:2},{sound:'constructor'}])
    assert.throws(()=>read({eyra:{summon:bad}}))
  for(const id of ['fireball','riftCub'])assert.throws(()=>read({[id]:{summon}}))
})
test('old cards retain silent A, explicit visuals follow lab timing and allow mute',()=>{
  assert.deepEqual(summonPlan(),{variant:'A',duration:620,sound:'off',hidden:false})
  assert.equal(summonPlan({visual:'M'}).sound,'M')
  assert.equal(summonPlan({visual:'D',sound:'off'}).sound,'off')
  assert.equal(summonPlan({visual:'off',sound:'B'}).hidden,true)
})
test('sound follows visual contact once across a skipped frame and pause',()=>{
  const plan=summonPlan({visual:'D',sound:'M'})
  assert.equal(plan.duration,1140)
  const at=(1140-50)*.56
  assert.deepEqual(cues(plan,0,0),[])
  assert.deepEqual(cues(plan,0,at-1),['M','strike'])
  assert.deepEqual(cues(plan,at-1,at),['impact'])
  assert.deepEqual(cues(plan,at,2000),[])
  assert.deepEqual(cues(summonPlan({visual:'B',sound:'F'}),0,900),['F','ignite','impact'])
  assert.deepEqual(cues(summonPlan(),0,900),[])
})
