import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,variants,validActionFx} from '../src/domain/actionFx.ts'
import {choices,groups} from '../src/creatures/settings.ts'
import {appearance,actionProfile,traitProfile} from '../src/workshop/appearance.ts'
import {animationSpan} from '../src/animation/actionTiming.ts'

const gain={...preset('shield'),guardVoice:'A',divineSpeed:0}
const broken={...preset('shield'),shatter:true,sound:'fracture',breakVoice:'B'}
test('sphere and fracture round trip independently across both layers',()=>{
 assert.deepEqual(variants.shield,choices.divineStyle)
 assert.ok(validActionFx(preset('shield')))
 for(const variant of Object.keys(choices.divineStyle))for(const divineMotion of Object.keys(choices.divineMotion)){
  const fx={...gain,variant,divineMotion,extra:{at:'impact',effect:{...broken,divineGlow:0}}}
  assert.ok(validActionFx(JSON.parse(JSON.stringify(fx))))
  assert.equal(animationSpan(fx),1800)
 }
})
test('sphere fields use workshop limits and fracture requires its own voice',()=>{
 for(const [key,,min,max] of groups['Божественный щит'])for(const n of [min-1,min,max,max+1,min+.5]){
  const effect={...broken,[key]:n}
  assert.equal(validActionFx({...gain,extra:{at:'start',effect}}),n===min||n===max)
  assert.ok(!validActionFx({...preset('heal'),[key]:n}))
 }
 for(const patch of [{divineMotion:'constructor'},{shatter:1},{divine:true},{guardVoice:'A'},{sound:'off'},{breakVoice:'X'},{visual:'heal'}])
  assert.ok(!validActionFx({...broken,...patch}))
})
test('persistent and action spheres share rarity with explicit zero taking priority',()=>{
 const style=appearance(()=>null)
 style.byRarity.legend.divine={divineStyle:'C',divineGlow:77,divineSpeed:137}
 assert.equal(traitProfile(style,true).divineGlow,77)
 assert.equal(actionProfile(style,'shield',false,false).divineGlow,style.unit.divineGlow)
 const layer={...actionProfile(style,'shield',true,false),...gain}
 assert.equal(layer.divineStyle,'C')
 assert.equal(layer.divineSpeed,0)
 assert.equal(style.byRarity.legend.divine.divineSpeed,137)
})

import {primaryCue,extraCue} from '../src/animation/actionTiming.ts'
import {stateActionPhase} from '../src/scene/states/model.ts'
test('fracture coincides with workshop release even when motion is frozen',()=>{
 for(const ms of [250,700,1800]){
  const fx={...broken,ms,divineSpeed:0}
  assert.equal(primaryCue(gain),0)
  assert.equal(primaryCue({...gain,ms},true),ms)
  assert.equal(primaryCue(fx),ms)
  assert.equal(extraCue(fx),ms)
  assert.equal(stateActionPhase(ms,ms).level,1)
  assert.equal(stateActionPhase(ms,ms).burst,0)
  assert.ok(stateActionPhase(ms+100,ms).burst>0)
  assert.equal(stateActionPhase(ms+399,ms).level,0)
 }
})
