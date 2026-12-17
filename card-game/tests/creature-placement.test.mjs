import test from 'node:test'
import assert from 'node:assert/strict'
import {placementPose,cueProgress} from '../src/animation/abilityCue.ts'
import {defaults,loadProfile} from '../src/creatures/settings.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {editor} from '../src/creatures/editor.ts'
import {sections} from '../src/creatures/sections.ts'

test('one-shot and cyclic placement cues use scene time and leave no persistent effect',()=>{
  for(const speed of [25,100,200]){
    const cue={start:10,loop:false}
    assert.equal(cueProgress(cue,9,speed),0)
    const t=cueProgress(cue,10+.43*100/speed,speed)
    assert.equal(placementPose(t).alpha,1)
    assert.equal(placementPose(cueProgress(cue,10+2*100/speed,speed)).alpha,0)
    assert.ok(cueProgress({...cue,loop:true},10+2*100/speed,speed)<.3)
  }
  assert.equal(placementPose(0).alpha,0)
})
test('selection only changes the placement style, old profiles and independent slot edits survive',()=>{
  const e=editor(loadProfile('{"settings":{"rattle":true,"auraColor":"ice"}}'),'desktop')
  assert.equal(e.current.placementSpeed,100)
  assert.equal(e.current.placementSize,100)
  assert.deepEqual(comparison('placement',e.current,false).map(v=>selection('placement',v.s)),
    ['A','B','C','D','E','F'].map(placementStyle=>({placementStyle})))
  e.select(1)
  e.write({placementStyle:'F',placementSize:133,placementColor:'ruby',placementSpeed:150})
  const next=editor(loadProfile(JSON.stringify(e.data)),'desktop')
  assert.equal(next.current.placementStyle,'A')
  next.select(1)
  assert.equal(next.current.placementStyle,'F')
  assert.equal(next.current.placementSize,133)
  assert.equal(next.current.placementColor,'ruby')
  assert.equal(next.current.placementSpeed,150)
  next.resetGroup(sections.placement.keys)
  assert.equal(next.current.placementStyle,defaults().placementStyle)
  assert.equal(next.current.placementSize,100)
  assert.equal(next.current.auraColor,'ice')
  assert.ok(next.current.rattle)
})

test('placement scale is bounded, independent of token size, and comparison preserves it',()=>{
  for(const [input,size] of [[0,80],[100,100],[300,140]]){
    const {settings:s}=loadProfile(JSON.stringify({settings:{size:97,placementSize:input}}))
    assert.equal(s.placementSize,size)
    for(const variant of comparison('placement',s,true)){
      assert.equal(variant.s.size,97)
      assert.equal(variant.s.placementSize,size)
    }
  }
})
