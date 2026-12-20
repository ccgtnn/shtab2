import test from 'node:test'
import assert from 'node:assert/strict'
import {readEdits,editedCard,duplicate} from '../src/domain/edits.ts'
import {withDefaults} from '../src/domain/fxSettings.ts'
import {choices,groups} from '../src/creatures/settings.ts'
import {placementFor,appearance} from '../src/workshop/appearance.ts'
import {battleCards,settingsKey} from '../src/workshop/fxDefaults.ts'
const read=cards=>readEdits(JSON.stringify({version:1,cards}))
const placement={placementStyle:'F',placementColor:'ruby',placementSpeed:25,placementSize:140,placementPower:10}
const reactionFx={hitStyle:'C',reactionShake:0,reactionSpeed:200,reactionPower:0}
test('placement and reactions survive edits, copies and defaults without mutating the original',()=>{
 for(const placementStyle of Object.keys(choices.placementStyle))for(const placementColor of Object.keys(choices.placementColor)){
  const patch={placement:{...placement,placementStyle,placementColor},reactionFx}
  const edits=read({eyra:patch})
  const card=editedCard('eyra',edits)
  const copy=duplicate('eyra',edits)
  for(const key of Object.keys(patch)){
   assert.deepEqual(card.profile[key],patch[key])
   assert.deepEqual(copy[key],patch[key])
   assert.notEqual(copy[key],edits.eyra[key])
  }
 }
})
test('profiles enforce workshop bounds and creature-only fields',()=>{
 for(const [name,group] of [['placement','При размещении'],['reactionFx','Реакции']]){
  for(const [key,,min,max] of groups[group]){
   if(['amount','armorVolume'].includes(key))continue
   for(const n of [min,max])assert.doesNotThrow(()=>read({eyra:{[name]:{[key]:n}}}))
   for(const n of [min-1,max+1,min+.5,null,'1'])assert.throws(()=>read({eyra:{[name]:{[key]:n}}}))
  }
  for(const v of [[],null,{placementColor:'constructor'},{placementStyle:'G'},{hitStyle:'D'},{amount:1},{hp:5}])
   assert.throws(()=>read({eyra:{[name]:v}}))
 }
 assert.throws(()=>read({bolt:{placement}}))
 assert.throws(()=>read({bolt:{reactionFx}}))
})
test('base, rarity, browser and card override only their own fields',()=>{
 const style=appearance(()=>null)
 style.byRarity.legend.placement={placementPower:62,placementColor:'ice'}
 const e=read({eyra:{placement:{placementSpeed:100},reactionFx:{reactionShake:0}}})
 const card=editedCard('eyra',e)
 const old=globalThis.localStorage
 try{
  globalThis.localStorage={getItem:k=>k===settingsKey?JSON.stringify({placement:{placementSpeed:120,placementColor:'rose'},reactionFx:{reactionShake:75,hitStyle:'B'}}):null}
  const [active]=battleCards([card])
  const look=placementFor(style,active)
  assert.equal(look.placementPower,62)
  assert.equal(look.placementColor,'rose')
  assert.equal(look.placementSpeed,100)
  assert.deepEqual(active.profile.reactionFx,{reactionShake:0,hitStyle:'B'})
  assert.deepEqual(card.profile.placement,{placementSpeed:100})
  assert.equal(withDefaults(editedCard('bolt',{}),{placement}).profile.placement,undefined)
 }finally{globalThis.localStorage=old}
})

import {impactFrames} from '../src/animation/creatureImpact.ts'
test('reaction clock respects contact, actual armor and HP, playback speed and slot reuse',()=>{
 const sample=impactFrames({hitStyle:'A',reactionSpeed:100})
 const loss={hp:2,armor:4,left:0,poison:false},card={}
 assert.equal(sample(1,card,undefined,5,0,loss,0),undefined)
 assert.equal(sample(1,card,reactionFx,5,0,loss,-1),undefined)
 const f=sample(1,card,reactionFx,5,1,loss,50)
 assert.equal(f.before.hp,7)
 assert.equal(f.before.armor,4)
 assert.equal(f.after.hp,5)
 assert.equal(f.after.armor,0)
 assert.equal(f.hitStyle,'C')
 assert.equal(f.hideAmount,true)
 assert.equal(f.reactionShake,0)
 assert.equal(f.reactionPower,0)
 assert.equal(Math.round(f.age),100)
 assert.equal(Math.round(sample(1,card,reactionFx,5,1.25).age),600)
 assert.equal(sample(1,card,reactionFx,5,1.5),undefined)
 assert.equal(sample(1,card,reactionFx,5,2,{...loss,block:'divine'},0),undefined)
 assert.equal(sample(1,card,reactionFx,0,2,loss,0),undefined)
 assert.ok(sample(1,card,reactionFx,5,3,loss,0))
 assert.equal(sample(1,{},reactionFx,5,3.1),undefined)
})

import {preset,validActionFx,variants} from '../src/domain/actionFx.ts'
test('placement is available as both cosmetic layers without granting a battlecry',()=>{
 assert.deepEqual(variants.placement,choices.placementStyle)
 const {placementStyle:variant,...fields}=placement
 const layer={...preset('placement'),variant,...fields}
 assert.equal(layer.sound,'off')
 assert.ok(validActionFx({...layer,extra:{at:'impact',effect:{...layer,variant:'A',placementSpeed:200}}}))
 for(const patch of [{placementStyle:'A'},{placementColor:'__proto__'},{placementSpeed:201},{placementSize:79},{placementPower:9},{visual:'aura'}])
  assert.ok(!validActionFx({...layer,...patch}))
})

import {placementActionTime} from '../src/animation/abilityCue.ts'
test('placement speed preserves action boundaries and the full animation',()=>{
 for(const speed of [25,100,200]){
  assert.equal(placementActionTime(0,speed),0)
  assert.equal(placementActionTime(1,speed),1)
  assert.ok(placementActionTime(.1,speed)<placementActionTime(.9,speed))
 }
 assert.equal(placementActionTime(.5,100),.5)
 assert.ok(placementActionTime(.5,25)<placementActionTime(.5,200))
})

import {primaryCue} from '../src/animation/actionTiming.ts'
test('workshop armor sounds have independent gain, voice and contact timing',()=>{
 const absorb={...preset('placement'),sound:'absorb',armorVolume:0}
 const pierce={...preset('shield'),sound:'pierce',breakVoice:'C',armorVolume:100}
 assert.ok(validActionFx({...absorb,extra:{at:'start',effect:pierce}}))
 for(const layer of [absorb,pierce]){
  assert.equal(primaryCue(layer),layer.ms)
  for(const armorVolume of [101,-1,0.5,null,'10'])assert.ok(!validActionFx({...layer,armorVolume}))
  assert.ok(!validActionFx({...layer,sound:'off'}))
 }
 assert.ok(!validActionFx({...absorb,breakVoice:'C'}))
 assert.ok(!validActionFx({...preset('fire'),armorVolume:50}))
})
