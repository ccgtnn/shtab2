import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,variants,validActionFx,applyActionDefaults} from '../src/domain/actionFx.ts'
import {choices,groups} from '../src/creatures/settings.ts'
import {animationSpan} from '../src/animation/actionTiming.ts'

test('all aura, venom and emblem variants round trip in either layer',()=>{
 for(const [visual,options] of [['aura',choices.auraStyle],['poison',choices.poisonEffect],['poisonMark',choices.poisonIcon]]){
  assert.deepEqual(variants[visual],options)
  for(const variant of Object.keys(options)){
   const layer={...preset(visual),variant}
   for(const [first,effect] of [[layer,preset('heal')],[preset('heal'),layer]]){
    const fx={...first,extra:{at:'impact',effect}}
    assert.ok(validActionFx(JSON.parse(JSON.stringify(fx))))
    assert.equal(animationSpan(fx),2000)
   }
  }
 }
})
test('each layer accepts only its workshop ranges and choices',()=>{
 for(const [key,,min,max] of [...groups['Аура'],...groups['Яд']]){
  const visual=key.startsWith('aura')?'aura':['poisonScale','poisonSpeed'].includes(key)?'poison':'poisonMark'
  for(const n of [min,max,min-1,max+1,min+.5]){
   const effect={...preset(visual),[key]:n}
   assert.equal(validActionFx({...preset('heal'),extra:{at:'start',effect}}),n===min||n===max)
   assert.ok(!validActionFx({...preset('windfury'),[key]:n}))
  }
 }
 for(const visual of ['poison','poisonMark','aura']){
  const key=visual==='aura'?'auraColor':'poisonColor'
  assert.ok(validActionFx({...preset(visual),[key]:'jade'}))
  for(const patch of [{[key]:'constructor'},{poisonStyle:'D'},{variant:'T1'},{poison:true},{aura:true}]){
   assert.ok(!validActionFx({...preset(visual),...patch}))
  }
  assert.equal(validActionFx({...preset(visual),poisonStyle:'C'}),visual==='poisonMark')
 }
})
test('cosmetic venom on a heal never adds a poison ability or changes the recipe',()=>{
 const step={action:'heal',amount:3},recipe={effects:[{when:'play',steps:[step]}]}
 const result=applyActionDefaults(recipe,{heal:preset('poison')})
 const {fx,...rules}=result.effects[0].steps[0]
 assert.deepEqual(rules,step)
 assert.equal(fx.visual,'poison')
 assert.equal(step.fx,undefined)
})

import {poisonActionPhase} from '../src/animation/poison.ts'
import {appearance} from '../src/workshop/appearance.ts'
test('speed changes the cosmetic curve without extending the tail',()=>{
 for(const ms of [250,700,1800])for(const speed of [25,100,200]){
  const at=t=>poisonActionPhase(t,ms,speed)
  assert.deepEqual([at(-1),at(0),at(ms+400),at(ms+401)],[0,0,1,1])
  assert.equal(Math.sign(at((ms+400)/2)-.5),Math.sign(speed-100))
 }
})
test('aura profile respects device and rarity without importing demo toggles or replacing the combat flask',()=>{
 const s=appearance(k=>JSON.stringify({settings:{poisonIcon:'C',auraSpeed:k.endsWith('desktop')?0:140,aura:true},
  byRarity:{legend:{aura:{auraPower:19}}}}))
 assert.equal(s.aura(false,false).auraSpeed,0)
 assert.equal(s.aura(true,true).auraSpeed,140)
 assert.equal(s.aura(true,false).auraPower,19)
 assert.equal(s.unit.aura,false)
 assert.equal(s.unit.poisonIcon,'B')
 assert.equal(s.poisonIcon,'C')
})
