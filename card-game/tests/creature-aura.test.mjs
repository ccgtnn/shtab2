import test from 'node:test'
import assert from 'node:assert/strict'
import {loadProfile} from '../src/creatures/settings.ts'
import {editor} from '../src/creatures/editor.ts'
import {auraVisible,wavePose} from '../src/scene/creature/aura.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {sections} from '../src/creatures/sections.ts'

test('only individual sources render, including staggered rows',()=>{
  const p=loadProfile(null),e=editor(p,'desktop')
  assert.ok(!p.settings.aura)
  e.toggle('aura',true)
  assert.ok(p.settings.aura)
  e.toggle('aura',true)
  assert.ok(!e.bulk.aura)
  e.toggle('aura',true)
  for(let n=1;n<=7;n++){
    p.count=n
    for(let i=0;i<n;i++)for(const side of [0,7]){
      e.select(side+i)
      assert.equal(auraVisible(e.current),side+i===Math.floor(n/2))
    }
  }
})
test('sources keep independent colours and reach, silence stops one only',()=>{
  const p=loadProfile(null),e=editor(p,'desktop')
  e.write({aura:false})
  e.select(0);e.write({aura:true,auraSpread:15,auraColor:'jade'})
  e.select(2);e.write({aura:true,auraSpread:90,auraColor:'ruby'})
  e.select(1);assert.ok(!auraVisible(e.current))
  e.select(0);e.write({silence:'B'})
  assert.ok(!auraVisible(e.current))
  e.select(2);assert.ok(auraVisible(e.current))
  assert.equal(e.current.auraSpread,90)
  assert.equal(e.current.auraColor,'ruby')
  assert.deepEqual(loadProfile(JSON.stringify(p)),p)
})
test('aura comparison only changes style, discarded indicator is not restored',()=>{
  const p=loadProfile('{"settings":{"auraRange":"row","auraSize":90}}'),e=editor(p,'desktop')
  e.select(1);e.write({aura:true,auraColor:'rose',hp:7})
  const samples=comparison('aura',e.current,false)
  assert.equal(samples.length,3)
  assert.deepEqual(selection('aura',samples[2].s),{auraStyle:'C'})
  assert.ok(!('auraRange' in e.current)&&!('auraSize' in e.current))
  e.resetGroup(sections.aura.keys)
  assert.equal(e.current.hp,7)
  assert.ok(!auraVisible(e.current))
})
test('spread changes radius independently of speed, zero spread hides the wave',()=>{
  const a=wavePose(.5,20),b=wavePose(.5,80)
  assert.ok(b.scale>a.scale)
  assert.equal(b.alpha,a.alpha)
  assert.equal(wavePose(.5,0).alpha,0)
  assert.equal(wavePose(1,100).alpha,0)
  assert.equal(wavePose(0,100).alpha,0)
})
test('approved wave is desktop-only and saved preferences override it',()=>{
  const s=loadProfile(null).settings
  assert.deepEqual([s.aura,s.auraStyle,s.auraColor,s.auraPower,s.auraSpeed,s.auraEdge,s.auraSpread,s.cloak],[false,'A','gold',75,75,2,32,false])
  assert.equal(loadProfile(null,'phone').settings.aura,false)
  const old=loadProfile('{"settings":{"cloak":true}}').settings
  assert.ok(old.cloak&&!old.aura)
  const saved=loadProfile('{"settings":{"aura":false,"auraStyle":"C","auraEdge":19,"auraSpread":80}}').settings
  assert.deepEqual([saved.aura,saved.auraStyle,saved.auraEdge,saved.auraSpread],[false,'C',19,80])
})

import {auraBounds} from '../src/scene/creature/aura.ts'
test('aura starts beyond the frame, expands independently of wave travel and fits shields',()=>{
  const s=loadProfile(null).settings
  for(const shape of ['circle','oval','card']){
    const base={...s,shape,legend:false}
    const normal=auraBounds(base),gold=auraBounds({...base,legend:true})
    assert.ok(normal.y>136&&gold.y>normal.y)
    assert.deepEqual(auraBounds({...base,auraSpread:100}),normal)
    assert.ok(auraBounds({...base,auraEdge:25}).y>normal.y)
    const guard=auraBounds({...base,taunt:'active',guardHeight:115})
    assert.ok(guard.y>220*1.15)
  }
  assert.equal(loadProfile('{"settings":{"aura":true,"auraSpread":29}}').settings.auraEdge,2)
})
