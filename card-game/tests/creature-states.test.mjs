import test from 'node:test'
import assert from 'node:assert/strict'
import {loadProfile} from '../src/creatures/settings.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {stateNames,demoPhase} from '../src/scene/states/model.ts'
import {shieldState} from '../src/scene/creature/silence.ts'

test('approved desktop preset, phone and old profiles remain independent',()=>{
  const s=loadProfile(null).settings
  assert.deepEqual([s.silence,s.chainSize,s.chainY,s.chainLight,s.chainSpeed,s.taunt,s.ghost],['off',88,0,31,100,'none',25])
  assert.equal(shieldState(s),'none')
  for(const v of [loadProfile(null,'phone'),loadProfile('{"settings":{"face":"02"}}')]){
    assert.equal(v.settings.silence,'off')
    assert.equal(v.settings.taunt,'none')
  }
  const custom=loadProfile('{"settings":{"silence":"B","chainLight":53,"taunt":"active"}}').settings
  assert.equal(custom.silence,'B')
  assert.equal(custom.chainLight,53)
})

test('each sample applies only visual flags and leaves silence, taunt and HP intact',()=>{
  const s=loadProfile(null).settings
  Object.assign(s,{taunt:'active',silence:'A'})
  const variants=comparison('effects',s,true)
  assert.equal(variants.length,6)
  for(const {s:v} of variants){
    const patch=selection('effects',v)
    assert.deepEqual(Object.keys(patch).sort(),[...stateNames].sort())
    assert.equal(v.hp,s.hp)
    assert.equal(v.armor,s.armor)
    assert.equal(shieldState({...s,...patch}),'suppressed')
  }
  assert.ok(stateNames.every(name=>variants.some(v=>v.s[name])))
})

test('combinations and per-slot settings round trip, temporary break never persists',()=>{
  const p=loadProfile(null)
  p.edits[2]={divine:true,freeze:true,barrier:true,bleed:true,dropPulse:false,dropX:44,dropSize:122,freezePower:67}
  assert.deepEqual(loadProfile(JSON.stringify(p)),p)
  for(const enabled of [true,false]){
    const demo={start:3,action:'play'}
    assert.ok(demoPhase(enabled,demo,4).burst>0)
    assert.equal(demoPhase(enabled,demo,5).level,Number(enabled))
  }
})

test('blood loops without consuming rounds or moving when speed is zero',async()=>{
  const {flowPose}=await import('../src/scene/creature/flow.ts')
  const s=loadProfile(null).settings
  assert.equal(s.bleedRounds,3)
  assert.deepEqual(flowPose(0,0,100),flowPose(6,0,100))
  assert.ok(flowPose(4,0,100).dy>flowPose(1,0,100).dy)
  assert.deepEqual(flowPose(0,1,0),flowPose(47,1,0))
  assert.notDeepEqual(flowPose(0,1,100),flowPose(0,2,100))
  assert.equal(loadProfile(JSON.stringify({settings:{bleedRounds:12}})).settings.bleedRounds,12)
  assert.equal(loadProfile(JSON.stringify({settings:{bleedRounds:0}})).settings.bleedRounds,1)
})

test('shield clears the gold rim and reserves room for its edge in a full row',async()=>{
  const {extent}=await import('../src/scene/creature/geometry.ts')
  const {field}=await import('../src/creatures/field.ts')
  const s={...loadProfile(null).settings,taunt:'none',divine:true}
  assert.ok(136*1.12*s.divineSize/100>157)
  for(const n of [1,6,7])for(const p of field(320,568,n,{...s,divineSize:135},{})){
    assert.ok(extent(p.s)>=136*1.14*1.35)
    assert.ok(extent(p.s)*p.scale<=p.r)
  }
})

test('small previews boost the number without changing saved size',async()=>{
  const {smallBoost}=await import('../src/scene/creature/flow.ts')
  assert.equal(smallBoost(1),1)
  assert.equal(smallBoost(.1),1.58)
  assert.ok(smallBoost(.22)>1)
})

test('each effect has a dedicated comparison and applies only its own controls',()=>{
  const original=loadProfile(null).settings
  for(const id of ['bleed','divine','freeze','barrier']){
    const rows=comparison(id,{...original,[id]:true},true)
    assert.equal(rows.length,6)
    for(const {s} of rows){
      const patch=selection(id,s)
      assert.equal(patch[id],true)
      for(const other of stateNames)if(other!==id)assert.ok(!(other in patch))
      assert.ok(!('taunt' in patch||'silence' in patch))
    }
  }
})
test('animation choices and count are stored independently of material',()=>{
  const p=loadProfile(null)
  Object.assign(p.settings,{divineMotion:'pulse',divineStyle:'C',dropMotion:'beat',bleedStyle:'B',bleedRounds:13})
  const saved=loadProfile(JSON.stringify(p))
  assert.deepEqual(saved,p)
  for(const [id,key,style] of [['bleed','dropMotion','bleedStyle'],['divine','divineMotion','divineStyle']]){
    const samples=comparison(id,p.settings,true)
    assert.equal(new Set(samples.slice(3).map(v=>v.s[key])).size,3)
    assert.ok(samples.slice(3).every(v=>v.s[style]===p.settings[style]))
    assert.ok(samples.slice(0,3).every(v=>v.s[key]===p.settings[key]))
  }
})

test('portrait comparison places each motion beside a material',()=>{
  const s=loadProfile(null).settings
  for(const key of ['bleed','divine','freeze','barrier']){
    const wide=comparison(key,s,true),phone=comparison(key,s,false)
    assert.deepEqual(phone,[0,3,1,4,2,5].map(i=>wide[i]))
  }
})
