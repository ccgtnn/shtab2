import test from 'node:test'
import assert from 'node:assert/strict'
import {loadProfile} from '../src/creatures/settings.ts'
import {editor} from '../src/creatures/editor.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {inactiveEffect,sections} from '../src/creatures/sections.ts'
import {veilPhase} from '../src/scene/creature/veil.ts'

test('old profiles keep the portrait visible and the section is complete',()=>{
  const {settings:s}=loadProfile('{"settings":{"face":"02"}}')
  assert.equal(s.cloak,false)
  assert.equal(inactiveEffect('cloak',s),'cloak')
  assert.deepEqual([...sections.cloak.keys].sort(),['cloak','cloakPower','cloakSpeed','cloakStyle','transparency'])
})
test('cloak comparison writes only the selected style and follows the slot',()=>{
  const p=loadProfile(null),e=editor(p,'desktop')
  e.select(7)
  e.write({divine:true,transparency:77})
  e.toggle('cloak')
  const list=comparison('cloak',e.current,false)
  assert.equal(list.length,3)
  assert.ok(list.every(v=>v.s.divine&&v.s.silence==='A'&&v.s.cloak))
  const patch=selection('cloak',list[1].s)
  assert.deepEqual(patch,{cloakStyle:'B'})
  e.write(patch)
  assert.equal(e.current.transparency,77)
  assert.deepEqual(loadProfile(JSON.stringify(p)),p)
  e.select(0)
  assert.equal(e.current.cloak,false)
  e.select()
  assert.ok(e.mixedEffect('cloak'))
  e.toggle('cloak',true)
  assert.ok(e.bulk.cloak&&!e.mixedEffect('cloak'))
  e.resetGroup(sections.cloak.keys,true)
  assert.equal(e.bulk.cloak,false)
  assert.equal(p.edits[7].divine,true)
})
test('cloak preview returns to either starting state and zero speed settles',()=>{
  for(const cloak of [true,false]){
    const s={cloak,cloakSpeed:0}
    const demo={start:10,action:'play'}
    assert.equal(veilPhase(s,demo,10).level,Number(cloak))
    assert.equal(veilPhase(s,demo,11).level,Number(!cloak))
    assert.deepEqual(veilPhase(s,demo,13),{level:Number(cloak),running:false})
  }
})
