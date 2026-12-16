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
  const p=loadProfile(null,'phone'),e=editor(p,'phone')
  e.select(7)
  e.write({divine:true,silence:'A',transparency:77})
  e.toggle('cloak')
  const list=comparison('cloak',e.current,false)
  assert.equal(list.length,4)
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

import {fogPixels,fogOffset} from '../src/scene/creature/fog.ts'
test('mist has openings, opaque banks and matching edges',()=>{
  const n=64,rgba=fogPixels(n)
  const alpha=rgba.filter((_,i)=>i%4===3)
  assert.ok(Math.min(...alpha)<20&&Math.max(...alpha)>210)
  for(let i=0;i<n;i++){
    assert.equal(alpha[i],alpha[n*(n-1)+i])
    assert.equal(alpha[i*n],alpha[i*n+n-1])
  }
})
test('mist speed zero freezes drift and creature slots retain different phases',()=>{
  assert.deepEqual(fogOffset(0,0,1),fogOffset(20,0,1))
  assert.notDeepEqual(fogOffset(0,0,1),fogOffset(0,0,2))
  const s=loadProfile(null).settings
  assert.deepEqual([s.cloakStyle,s.transparency,s.cloakPower,s.cloakSpeed],['D',23,47,100])
  assert.equal(s.cloak,false)
  const d=comparison('cloak',{...s,cloak:true},true)[3]
  assert.deepEqual(selection('cloak',d.s),{cloakStyle:'D'})
  assert.equal(loadProfile(JSON.stringify({settings:d.s})).settings.cloakStyle,'D')
})
test('desktop fog respects saved overrides and leaves the phone preset alone',()=>{
  const phone=loadProfile(null,'phone').settings
  assert.deepEqual([phone.cloak,phone.cloakStyle,phone.transparency,phone.cloakPower],[false,'C',58,75])
  const saved=loadProfile('{"settings":{"cloak":false,"cloakStyle":"B","transparency":40,"cloakPower":30}}').settings
  assert.deepEqual([saved.cloak,saved.cloakStyle,saved.transparency,saved.cloakPower],[false,'B',40,30])
})
