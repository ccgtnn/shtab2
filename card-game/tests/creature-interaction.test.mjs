import test from 'node:test'
import assert from 'node:assert/strict'
import {editor} from '../src/creatures/editor.ts'
import {loadProfile} from '../src/creatures/settings.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {stateNames} from '../src/scene/states/model.ts'

for(const key of stateNames)test(key+' uses the same flag, samples and target throughout',()=>{
  const e=editor(loadProfile(null),'desktop')
  e.toggle(key)
  assert.ok(e.current[key])
  assert.equal(e.mixed(key),false)
  assert.equal(e.bulk[key],true)
  for(const {s} of comparison(key,e.current,true)){
    assert.equal(s[key],true)
    assert.equal(s.taunt,e.current.taunt)
    assert.equal(s.silence,e.current.silence)
    assert.equal(s.legend,e.current.legend)
  }
  e.select(0)
  e.toggle(key)
  assert.equal(e.current[key],false)
  assert.ok(comparison(key,e.current,false).every(v=>!v.s[key]))
  e.select(7)
  assert.ok(e.current[key])
  e.select()
  assert.ok(e.mixed(key))
  e.toggle(key,true)
  assert.equal(e.mixed(key),false)
  assert.ok(e.bulk[key])
  e.toggle(key,true)
  assert.equal(e.bulk[key],false)
  assert.equal(e.current[key],false)
})

test('zero intensity can be recovered without replacing custom nonzero levels',()=>{
  const e=editor(loadProfile(null),'desktop')
  e.write({divinePower:0})
  e.toggle('divine')
  assert.ok(e.current.divinePower>0)
  e.write({divinePower:42})
  e.toggle('divine')
  e.toggle('divine')
  assert.equal(e.current.divinePower,42)
})

test('material selection does not replace motion or other effects',()=>{
  const p=loadProfile(null)
  const e=editor(p,'desktop')
  e.write({divine:true,freeze:true,divineMotion:'orbit'})
  const v=comparison('divine',e.current,true)[2]
  assert.equal(v.s.freeze,true)
  e.write(selection('divine',v.s))
  assert.equal(e.current.divineStyle,'C')
  assert.equal(e.current.divineMotion,'orbit')
  assert.equal(e.current.freeze,true)
})

test('field toggle restores invisible shields and keeps individual brightness',()=>{
  const e=editor(loadProfile(null),'desktop')
  e.select(0)
  e.write({divinePower:0})
  e.select(7)
  e.write({divinePower:39})
  e.select()
  e.toggle('divine',true)
  assert.ok(e.bulk.divinePower>0)
  e.select(7)
  assert.equal(e.current.divinePower,39)
  assert.ok(e.current.divine)
})

test('other comparisons preserve the effects visible on the selected creature',()=>{
  const s={...loadProfile(null).settings,divine:true,freeze:true}
  for(const key of ['frames','taunts','knights','finishes','rarity','stats','silence']){
    assert.ok(comparison(key,s,false).every(v=>v.s.divine&&v.s.freeze))
  }
  for(const v of comparison('effects',s,true))assert.deepEqual({...s,...selection('effects',v.s)},v.s)
})
