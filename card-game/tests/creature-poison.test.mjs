import test from 'node:test'
import assert from 'node:assert/strict'
import {poisonPose,poisonEnabled,poisonTimeline} from '../src/animation/poison.ts'
import {defaults,chains,loadProfile} from '../src/creatures/settings.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {inactiveEffect,owner,sections} from '../src/creatures/sections.ts'
import {editor} from '../src/creatures/editor.ts'

test('poison cue fades completely and every form of silence suppresses it',()=>{
  assert.equal(poisonPose(0).alpha,0)
  assert.equal(poisonPose(.4).alpha,1)
  assert.equal(poisonPose(1).alpha,0)
  const s=defaults()
  assert.equal(poisonEnabled({...s,poison:false}),false)
  assert.equal(poisonEnabled({...s,poison:true}),true)
  for(const silence of Object.keys(chains))assert.equal(poisonEnabled({...s,poison:true,silence}),false)
})
test('trigger comparison changes only the animation, never the mount or other marks',()=>{
  const e=editor(loadProfile('{"settings":{"poison":true,"poisonStyle":"B","rattle":true}}'),'desktop')
  assert.equal(owner('poisonFx'),'poison')
  assert.equal(inactiveEffect('poisonFx',{...defaults(),poison:false}),'poison')
  assert.deepEqual(comparison('poisonFx',e.current,false).map(v=>selection('poisonFx',v.s)),
    ['A','B','C'].map(poisonEffect=>({poisonEffect})))
  e.select(0)
  e.write({poisonEffect:'C',poisonScale:137,poisonSpeed:160})
  const restored=editor(loadProfile(JSON.stringify(e.data)),'desktop')
  assert.equal(restored.current.poisonScale,100)
  restored.select(0)
  assert.equal(restored.current.poisonStyle,'B')
  assert.equal(restored.current.poisonScale,137)
  assert.equal(restored.current.poisonSpeed,160)
  assert.equal(restored.current.poisonEffect,'C')
  restored.resetGroup(sections.poison.keys)
  assert.equal(restored.current.poisonEffect,'A')
  assert.ok(restored.current.rattle)
})

import {field} from '../src/creatures/field.ts'
import {poisonPairs} from '../src/creatures/poisonDemo.ts'
import {timing,presets} from '../src/animation/presets.ts'

test('contact precedes poison, then zero HP, then death and reset',()=>{
  const contact=220+timing(presets.medium).contact
  for(const speed of [60,100,160]){
    const at=t=>poisonTimeline(t,speed,false)
    const zero=contact+90+95000/speed
    assert.equal(at(contact).effect,0)
    assert.ok(at(contact+200).effect>0)
    assert.equal(at(zero-1).lethal,false)
    assert.ok(at(zero).lethal&&at(zero).deathAge<0)
    assert.equal(at(zero+240).deathAge,0)
    assert.equal(at(5000).running,false)
  }
})

test('poison kills the opposite target only and reflows its row in both directions',()=>{
  for(const id of [1,8]){
    const settings={...defaults(),poison:true,silence:'off'}
    const edits={[id]:{hp:12}}
    const saved=structuredClone({settings,edits})
    const slots=field(800,600,3,settings,edits)
    const original=slots.map(p=>p.x)
    const {roles,pairs}=poisonPairs(slots,{start:0,loop:true},800,600,false,slots,id)
    assert.equal(pairs.length,1)
    const [link]=pairs
    assert.equal(roles.get(slots.find(p=>p.id===id)).source,true)
    assert.equal(roles.get(slots.find(p=>p.id===(id+7)%14)).source,false)
    link.advance(2.7)
    assert.ok(link.frame.lethal)
    assert.equal(link.attacker.hp,12)
    const moved=slots.filter((p,i)=>p.x!==original[i])
    assert.equal(moved.length,2)
    assert.ok(moved.every(p=>(p.id>=7)!==(id>=7)))
    link.advance(3.3)
    assert.equal(link.frame.lethal,false)
    assert.deepEqual(slots.map(p=>p.x),original)
    assert.deepEqual({settings,edits},saved)
  }
})

test('liquid rises independently of the fading bubbles and stays full through lethal damage',()=>{
  assert.equal(poisonPose(0).level,0)
  let previous=0
  for(let i=1;i<=100;i++){
    const {level}=poisonPose(i/100)
    assert.ok(level>=previous&&level<=1)
    previous=level
  }
  assert.equal(previous,1)
  assert.equal(poisonPose(1).alpha,0)
  assert.equal(poisonPose(0).level,0)
})

test('approved poison defaults apply to new desktop profiles only',()=>{
  const preset=s=>[s.poison,s.poisonEffect,s.poisonScale,s.poisonSpeed]
  assert.deepEqual(preset(loadProfile(null).settings),[true,'A',100,154])
  assert.deepEqual(preset(loadProfile(null,'phone').settings),[false,'A',100,100])
  assert.deepEqual(preset(loadProfile('{"settings":{"poison":false,"poisonEffect":"B","poisonScale":110,"poisonSpeed":99}}').settings),[false,'B',110,99])
  assert.equal(loadProfile('{"settings":{}}').settings.poison,false)
})
