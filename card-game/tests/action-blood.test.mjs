import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,validActionFx,variants,applyActionDefaults} from '../src/domain/actionFx.ts'
import {choices,groups} from '../src/creatures/settings.ts'
import {animationSpan} from '../src/animation/actionTiming.ts'

test('workshop drops and rattle marks round trip independently, including zero and false',()=>{
 assert.deepEqual(variants.bleed,choices.bleedStyle)
 assert.deepEqual(variants.rattleMark,choices.rattleIcon)
 assert.deepEqual(variants.rattle,choices.rattleIcon)
 for(const variant of Object.keys(choices.bleedStyle))for(const dropMotion of Object.keys(choices.dropMotion)){
  const drop={...preset('bleed'),variant,dropMotion,dropPulse:false,flowSpeed:0,dropY:-100,bleedRounds:99}
  const sign={...preset('rattleMark'),variant,rattleStyle:'C',rattleGlow:0,rattleColor:'gold'}
  const pulse={...preset('rattle'),variant,rattleSize:123,rattleColor:'ruby',rattleY:-10}
  for(const [primary,effect] of [[drop,sign],[pulse,drop],[sign,pulse]]){
   const fx={...primary,extra:{at:'impact',effect}}
   assert.ok(validActionFx(JSON.parse(JSON.stringify(fx))))
   assert.equal(animationSpan(fx),1800)
  }
 }
})
test('workshop limits and strict option ownership on each layer',()=>{
 for(const [visual,group] of [['bleed','Капля крови'],['rattleMark','Предсмертный хрип']]){
  for(const [key,,min,max] of groups[group])for(const n of [min,max,min-1,max+1,min+.5]){
   const effect={...preset(visual),[key]:n}
   assert.equal(validActionFx(effect),n===min||n===max)
   assert.equal(validActionFx({...preset('heal'),extra:{at:'start',effect}}),n===min||n===max)
   assert.ok(!validActionFx({...preset('poison'),[key]:n}))
  }
 }
 for(const patch of [{dropPulse:1},{dropPulse:'false'},{dropMotion:'constructor'},{bleed:true},{rattleY:0}]){
  assert.ok(!validActionFx({...preset('bleed'),...patch}))
 }
 for(const patch of [{dropPulse:false},{rattleStyle:'Z'},{rattleColor:'red'},{rattle:true}]){
  assert.ok(!validActionFx({...preset('rattle'),...patch}))
 }
})
test('death defaults preserve the original trigger and custom visuals',()=>{
 const fx={...preset('rattle'),rattleColor:'ice',extra:{at:'impact',effect:{...preset('bleed'),dropPulse:false}}}
 const step={action:'damage',amount:1},own={...step,fx:preset('fire')}
 const recipe={effects:[{when:'death',steps:[step,own]}]}
 const copy=applyActionDefaults(recipe,{rattle:fx})
 assert.deepEqual(copy.effects[0].steps,[{...step,fx},own])
 assert.equal(step.fx,undefined)
})

import {bleedActionTime,bleedPhase} from '../src/scene/states/model.ts'
import {actionProfile,appearance} from '../src/workshop/appearance.ts'

test('the workshop drop peaks at impact and disappears after the shared tail',()=>{
 for(const ms of [250,700,1800]){
  const at=t=>bleedPhase(false,{start:0,action:'play'},bleedActionTime(t,ms))
  assert.equal(at(0).level,0)
  assert.equal(at(ms).burst,1)
  assert.equal(at(ms+200).level,1)
  assert.equal(at(ms+400).level,0)
  assert.equal(at(ms+400).running,false)
 }
})
test('profile overrides follow rarity without importing a simulated status',()=>{
 const style=appearance(()=>JSON.stringify({settings:{bleed:true,bleedRounds:7},byRarity:{
  legend:{bleed:{dropPulse:false,flowSpeed:0},rattle:{rattleColor:'ruby',rattleSize:130}}}}))
 const drop=actionProfile(style,'bleed',true,true)
 assert.deepEqual([drop.bleed,drop.bleedRounds,drop.dropPulse,drop.flowSpeed],[false,7,false,0])
 assert.equal(actionProfile(style,'rattle',true,true).rattleColor,'ruby')
 assert.equal(actionProfile(style,'rattleMark',true,true).rattleSize,130)
 assert.notEqual(actionProfile(style,'rattle',false,true).rattleColor,'ruby')
})
