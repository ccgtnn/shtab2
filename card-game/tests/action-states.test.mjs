import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,validActionFx,variants} from '../src/domain/actionFx.ts'
import {controlsFor} from '../src/domain/traitFx.ts'
import {groups} from '../src/creatures/settings.ts'
import {traitProfile,actionProfile,appearance} from '../src/workshop/appearance.ts'

for(const [visual,group] of [['silence','Безмолвие'],['freeze','Заморозка']]){
 test(visual+' uses the workshop limits in either action layer',()=>{
  assert.deepEqual(controlsFor(visual)?.fields,groups[group])
  for(const [key,,min,max] of groups[group])for(const value of [min-1,min,max,max+1,min+.5,null,'0']){
   const layer={...preset(visual),[key]:value}
   const valid=value===min||value===max
   assert.equal(validActionFx(layer),valid)
   assert.equal(validActionFx({...preset('heal'),extra:{at:'impact',effect:layer}}),valid)
   assert.ok(!validActionFx({...preset('barrier'),[key]:value}))
  }
 })
}
test('chain parameters and shell settings survive both independent layers',()=>{
 for(const variant of Object.keys(variants.silence)){
  const a={...preset('silence'),variant,chainSize:140,chainY:-45,chainLight:0,chainSpeed:0}
  const b={...a,chainSize:65,chainY:45,chainLight:100,chainSpeed:200}
  const ice={...preset('freeze'),variant:'shell',freezeSpeed:0,freezePower:0}
  for(const [first,effect] of [[a,b],[a,ice],[ice,{...ice,freezeSpeed:200}]]){
   const fx={...first,extra:{at:'start',effect}}
   assert.ok(validActionFx(JSON.parse(JSON.stringify(fx))))
  }
 }
})
test('group ice has no shell sliders or stray fields on import',()=>{
 for(const variant of ['blizzard','wave','volley']){
  const layer={...preset('freeze'),variant}
  assert.equal(controlsFor('freeze',variant),undefined)
  assert.ok(validActionFx(layer))
  assert.ok(!validActionFx({...layer,freezePower:10}))
  assert.ok(!validActionFx({...preset('heal'),extra:{at:'start',effect:{...layer,freezeSpeed:0}}}))
 }
})
test('persistent looks and actions share target rarity without activating workshop statuses',()=>{
 const style=appearance(k=>k.includes('creatures')?JSON.stringify({settings:{silence:'B',chainSize:94},
  byRarity:{normal:{freeze:{freezeSpeed:0}},legend:{freeze:{freezePower:31,freeze:true},
   silence:{chainSize:135,chainLight:0,silence:'C'},cloak:{cloakStyle:'D',cloakSpeed:17,cloak:true},
   barrier:{barrierPower:0,barrierSpeed:42,barrier:true}}}}):null)
 assert.equal(style.silence,'B')
 assert.equal(traitProfile(style,false).chainSize,94)
 assert.equal(traitProfile(style,false).freezeSpeed,0)
 for(const layer of [traitProfile(style,true),...['silence','cloak','barrier','freeze'].map(v=>actionProfile(style,v,true,true))]){
  assert.equal(layer.chainSize,135)
  assert.equal(layer.chainLight,0)
  assert.equal(layer.freezePower,31)
  assert.equal(layer.cloakStyle,'D')
  assert.equal(layer.cloakSpeed,17)
  assert.equal(layer.barrierPower,0)
  assert.equal(layer.barrierSpeed,42)
  assert.equal(layer.silence,'off')
  assert.ok(!layer.freeze&&!layer.cloak&&!layer.barrier)
 }
})
