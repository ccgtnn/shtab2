import test from 'node:test'
import assert from 'node:assert/strict'
import {windFrame,windAngle} from '../src/animation/wind.ts'
import {defaults,loadProfile} from '../src/creatures/settings.ts'
import {editor} from '../src/creatures/editor.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {sections} from '../src/creatures/sections.ts'

const s={...defaults('phone'),windfury:true}
test('wind follows the field editor, profile and independent group reset',()=>{
  const e=editor(loadProfile(null,'phone'),'phone')
  e.select(2)
  e.toggle('windfury')
  e.write({windSpeed:172,hp:9})
  assert.equal(e.mixedEffect('windfury'),true)
  const saved=loadProfile(JSON.stringify(e.data),'phone')
  assert.equal(saved.edits[2].windSpeed,172)
  assert.equal(saved.settings.windfury,false)
  e.resetGroup(sections.windfury.keys)
  assert.equal(e.current.windfury,false)
  assert.equal(e.current.hp,9)
  e.select()
  e.toggle('windfury',true)
  assert.equal(e.mixedEffect('windfury'),false)
  assert.equal(e.current.windfury,true)
})
test('wind comparison only replaces the path and both heads complete a full orbit',()=>{
  const samples=comparison('windfury',s,false)
  assert.equal(samples.length,3)
  for(const {s:v} of samples){
    assert.deepEqual(selection('windfury',v),{windStyle:v.windStyle})
    assert.ok(Math.abs(windAngle(v,2,0)-windAngle(v,0,0)-2*Math.PI)<1e-6)
    assert.ok(Math.abs(windAngle(v,1,1)-windAngle(v,1,0)-Math.PI)<1e-6)
  }
})
test('wind drops one stream, surges, goes quiet and refills on the preview clock',()=>{
  const cue={start:0,loop:true}
  const frame=t=>windFrame(s,t,cue)
  assert.deepEqual([0,1,2.6,4.2,5.5].map(t=>frame(t).left),[2,1,0,2,2])
  assert.ok(frame(1).burst>0&&frame(1.28).pulse>.7)
  assert.equal(windFrame({...s,windLeft:'1'},5).left,1)
  for(const patch of [{freeze:true},{state:'spent'},{state:'tired'},{silence:'A'},{windfury:false}])
    assert.equal(windFrame({...s,...patch},1,cue).left,0)
})
test('one-shot preview restores the chosen count without modifying the profile',()=>{
  const quiet={...s,windLeft:'0'}
  const cue={start:1,loop:false}
  assert.equal(windFrame(quiet,5.1,cue).left,2)
  assert.equal(windFrame(quiet,6.5,cue).left,0)
  assert.equal(windFrame(quiet,6.5,cue).playing,false)
})
