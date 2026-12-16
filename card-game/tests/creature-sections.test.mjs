import test from 'node:test'
import assert from 'node:assert/strict'
import {sections,owner,inactiveEffect} from '../src/creatures/sections.ts'
import {defaults,loadProfile} from '../src/creatures/settings.ts'
import {editor} from '../src/creatures/editor.ts'
import {categories} from '../src/creatures/comparisons.ts'
import {shieldState} from '../src/scene/creature/silence.ts'

test('every saved control has exactly one section and each specialised comparison has an owner',()=>{
  const keys=Object.values(sections).flatMap(v=>v.keys)
  assert.deepEqual(keys.sort(),Object.keys(defaults()).sort())
  for(const id of Object.keys(categories))if(id!=='effects')assert.ok(sections[owner(id)])
})
test('guard and silence own all their parameters and resets are independent',()=>{
  const e=editor(loadProfile(null),'desktop')
  e.write({taunt:'active'})
  const guard=['taunt','tauntStyle','finish','guardWidth','guardHeight','relief','ghost']
  const chains=['silence','chainSize','chainY','chainLight','chainSpeed']
  assert.deepEqual([...sections.taunts.keys].sort(),guard.sort())
  assert.deepEqual([...sections.silence.keys].sort(),chains.sort())
  e.select(7)
  e.write({taunt:'none',finish:'facet',guardWidth:105,silence:'C',chainY:13,hp:7})
  e.resetGroup(sections.taunts.keys)
  assert.equal(e.current.silence,'C')
  assert.equal(e.current.chainY,13)
  assert.equal(e.current.finish,'plain')
  assert.equal(shieldState(e.current),'suppressed')
  e.resetGroup(sections.silence.keys)
  assert.equal(e.current.hp,7)
  assert.equal(e.current.chainY,0)
})
test('toggling silence remembers the chain for each creature and reveals the original guard',()=>{
  const e=editor(loadProfile(null),'desktop')
  e.write({taunt:'active'})
  for(const [i,silence] of [[0,'C'],[7,'B']]){
    e.select(i)
    e.write({silence})
    e.toggle('silence')
    assert.equal(shieldState(e.current),'active')
  }
  for(const [i,silence] of [[0,'C'],[7,'B']]){
    e.select(i)
    e.toggle('silence')
    assert.equal(e.current.silence,silence)
    assert.equal(shieldState(e.current),'suppressed')
    e.toggle('taunts')
    assert.equal(shieldState(e.current),'none')
    assert.equal(e.current.silence,silence)
  }
})

test('disabled effects do not display a forced preview, including guard styles and silence',()=>{
  const s=defaults('phone')
  for(const key of ['taunts','knights','finishes','silence','bleed','divine','freeze','barrier']){
    assert.ok(inactiveEffect(key,s))
    assert.equal(inactiveEffect(key,{...s,taunt:'active',silence:'A',bleed:true,divine:true,freeze:true,barrier:true}),undefined)
  }
  assert.equal(inactiveEffect('frames',s),undefined)
})
test('restoring the phone section discards transient chains',()=>{
  const e=editor(loadProfile(null,'phone'),'phone')
  e.write({silence:'C'})
  e.toggle('silence')
  e.resetGroup(sections.silence.keys)
  e.toggle('silence')
  assert.equal(e.current.silence,'A')
})

import {menuGroups,effects,turnVisible} from '../src/creatures/sections.ts'
test('both menus cover every entry once in quick-button order',()=>{
  const ids=menuGroups.flatMap(([,keys])=>[...keys])
  for(const list of [sections,categories])assert.deepEqual(ids.filter(id=>id in list).sort(),Object.keys(list).sort())
  assert.deepEqual(ids.filter(id=>effects.includes(id)),effects)
})
test('turn controls follow the visible state or the active comparison',()=>{
  const shown=(s,id)=>sections.turn.keys.filter(k=>turnVisible(k,s,false,id))
  assert.deepEqual(shown('ready'),['state','readyY','turnLight','turnSpeed'])
  assert.deepEqual(shown('normal'),['state'])
  assert.deepEqual(shown('chosen'),['state','turnLight','turnWidth'])
  assert.ok(!shown('ready','sleep').includes('readyY'))
  assert.ok(!shown('tired','targets').includes('sleepPath'))
  assert.ok(shown('normal','turn').includes('readyY'))
})
