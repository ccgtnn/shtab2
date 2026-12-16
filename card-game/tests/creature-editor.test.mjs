import test from 'node:test'
import assert from 'node:assert/strict'
import {editor} from '../src/creatures/editor.ts'
import {loadProfile} from '../src/creatures/settings.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'

test('selecting a silence demo only writes silence to the selected slot',()=>{
  const p=loadProfile(null),e=editor(p,'desktop')
  p.settings.silence='off'
  p.settings.taunt='none'
  e.select(7)
  const original=structuredClone(p)
  const variant=comparison('silence',e.current,false)[1].s
  e.write(selection('silence',variant))
  assert.equal(e.current.silence,'A')
  assert.equal(e.current.taunt,'none')
  assert.deepEqual(p.settings,original.settings)
  assert.deepEqual(p.edits[7],{...original.edits[7],silence:'A'})
  e.resetSlot()
  assert.equal(e.selected,7)
  assert.equal(e.current.silence,'off')
})

test('comparison clears silence in shield samples without altering the source',()=>{
  const s={...loadProfile(null).settings,taunt:'suppressed',silence:'C'}
  for(const key of ['finishes','knights','taunts']){
    const variants=comparison(key,s,false)
    assert.ok(variants.every(v=>v.s.taunt==='active'&&v.s.silence==='off'))
    assert.ok(!('silence' in selection(key,variants[0].s)))
  }
  assert.equal(s.silence,'C')
  assert.equal(s.taunt,'suppressed')
})

test('bulk values reflect visible slots only, and reset only requested keys',()=>{
  const p=loadProfile(null),e=editor(p,'desktop')
  p.count=1
  p.edits[0]={legend:false,chainSize:123}
  p.edits[7]={legend:false}
  e.select(undefined)
  assert.equal(e.mixed('legend'),false)
  assert.equal(e.bulk.legend,false)
  e.write({chainSize:120},true)
  e.resetGroup(['chainSize'],true)
  assert.equal(p.edits[0].legend,false)
  assert.equal(e.bulk.chainSize,88)
  assert.equal(p.edits[2].legend,true)
})

test('individual group reset inherits overrides and never changes other slots',()=>{
  const p=loadProfile(null),e=editor(p,'desktop')
  p.settings.chainY=20
  e.select(0)
  e.write({chainY:-3,attack:22})
  e.resetGroup(['chainY'])
  assert.equal(e.current.chainY,20)
  assert.equal(e.current.attack,22)
  assert.equal(p.settings.chainY,20)
  assert.equal(p.edits[2].legend,true)
})

test('same-density layers are shared, discarded on view change and refreshed on demand',async()=>{
  const {layerCache}=await import('../src/scene/creature/cache.ts')
  const cache=layerCache()
  const previous=globalThis.document
  let created=0
  globalThis.document={createElement(){
    created++
    return {getContext:()=>({scale(){},translate(){}})}
  }}
  try{
    const get=key=>cache.get([key],1,()=>{})
    const face=get('face')
    get('rim')
    cache.prune()
    assert.equal(get('face'),face)
    cache.prune()
    get('rim')
    assert.equal(created,3)
  }finally{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  }
})
