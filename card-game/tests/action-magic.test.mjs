import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,validActionFx,variants} from '../src/domain/actionFx.ts'
import {primaryCue} from '../src/animation/actionTiming.ts'
import {appearance} from '../src/workshop/appearance.ts'
const meteor={...preset('fire'),variant:'meteor',magicIntensity:0,magicVolume:100}
const bolt={...preset('lightning'),variant:'bolt',magicIntensity:150,magicVolume:0,boltVoice:'body',stormProfile:'near'}
test('fire and lightning settings survive either layer without moving contact',()=>{
 for(const school of ['fire','lightning'])for(const variant of Object.keys(variants[school])){
  const layer={...preset(school),variant,magicIntensity:150,magicVolume:0}
  for(const [base,effect] of [[layer,bolt],[meteor,layer]]){
   assert.ok(validActionFx(JSON.parse(JSON.stringify({...base,extra:{at:'start',effect}}))))
   assert.equal(primaryCue(base),base.ms)
  }
 }
})
test('spell visuals, volume, mix and bolt voices have independent limits',()=>{
 for(const boltVoice of ['dry','body','double'])for(const stormProfile of ['balance','near','far'])
  assert.ok(validActionFx({...bolt,boltVoice,stormProfile}))
 for(const patch of [{variant:'tempest'},{boltVoice:'constructor'},{stormProfile:'constructor'},{sound:'off'},{magicIntensity:-1},{magicIntensity:151},{magicIntensity:2.5},{magicVolume:null},{magicVolume:101},{seed:9}]){
  assert.ok(!validActionFx({...bolt,...patch}))
 }
 assert.ok(validActionFx({...preset('fire'),magicIntensity:0,sound:'off'}))
 assert.ok(!validActionFx({...preset('burn'),magicIntensity:30}))
 assert.ok(!validActionFx({...meteor,stormProfile:'near'}))
 assert.ok(!validActionFx({...preset('ice'),magicVolume:1}))
})
test('sandbox overrides are variant-specific and cannot alter the action duration',()=>{
 const levels=[0,10,25,35,20,74,85]
 const style=appearance(k=>k.endsWith('.bolt')?JSON.stringify({intensity:34,boltVoice:'dry',levels,ms:1}):null)
 const fx=preset('lightning')
 assert.equal(style.magic(fx).intensity,34)
 assert.equal(style.magic(fx).boltVoice,'dry')
 assert.deepEqual(style.magic(fx).levels,levels)
 assert.equal(style.magic({...fx,variant:'chain'}).intensity,100)
 assert.equal(style.magic(bolt).intensity,150)
 assert.equal(style.magic(bolt).boltVoice,'body')
 assert.equal(fx.ms,700)
})
