import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,variants,validActionFx,applyActionDefaults} from '../src/domain/actionFx.ts'
import {choices,groups} from '../src/creatures/settings.ts'
import {animationSpan} from '../src/animation/actionTiming.ts'

test('life and rebirth signs combine with their triggers in both orders',()=>{
  for(const key of ['lifesteal','rebirth']){
    const name=key+'Mark'
    assert.deepEqual(variants[name],choices[key+'Icon'])
    for(const variant of Object.keys(variants[name])){
      const mark={...preset(name),variant,[key+'Style']:'B',[key+'Color']:'gold',[key+'Y']:-15}
      const trigger=preset(key)
      for(const [first,effect] of [[mark,trigger],[trigger,mark]]){
        const fx={...first,extra:{at:'impact',effect}}
        assert.ok(validActionFx(JSON.parse(JSON.stringify(fx))))
        assert.equal(animationSpan(fx),1800)
      }
    }
  }
})
test('workshop limits and option ownership are enforced on both layers',()=>{
  for(const [name,group] of [['lifesteal','Похищение жизни'],['rebirth','Перерождение']]){
    for(const [key,,min,max] of groups[group]){
      const visual=key==='lifeSpeed'||key==='lifePower'?'lifesteal':name+'Mark'
      for(const n of [min,max,min-1,max+1,min+.25]){
        const layer={...preset(visual),[key]:n}
        assert.equal(validActionFx(layer),n===min||n===max)
        assert.equal(validActionFx({...preset('heal'),extra:{at:'impact',effect:layer}}),n===min||n===max)
        assert.ok(!validActionFx({...preset('rebirth'),[key]:n}))
      }
    }
  }
  for(const patch of [{lifestealColor:'constructor'},{lifestealStyle:'A'},{rebirth:true},{variant:'A'}])
    assert.ok(!validActionFx({...preset('lifesteal'),...patch}))
})
test('a cosmetic flow cannot turn damage into healing or revive a unit',()=>{
  const step={action:'damage',amount:2},recipe={effects:[{when:'play',steps:[step]}]}
  const fx={...preset('lifesteal'),extra:{at:'impact',effect:preset('rebirth')}}
  const result=applyActionDefaults(recipe,{damage:fx})
  assert.deepEqual(result.effects[0].steps,[{...step,fx}])
  assert.deepEqual(step,{action:'damage',amount:2})
})

import {lifeActionTime,lifeTiming} from '../src/animation/lifeTiming.ts'
import {lifeFlow,lifeAction} from '../src/scene/creature/lifeFlow.ts'
import {rebirthActionPhase} from '../src/scene/creature/rebirth.ts'
import {impact} from '../src/animation/summon.ts'

test('action contact and fade stay aligned across flow speeds and short chains',()=>{
  for(const ms of [250,700,1800]){
    assert.equal(rebirthActionPhase(0,ms),0)
    assert.ok(Math.abs(.21+.79*rebirthActionPhase(ms,ms)-impact.F)<1e-9)
    assert.equal(rebirthActionPhase(ms+400,ms),1)
    for(const speed of [50,100,180]){
      assert.equal(lifeActionTime(0,ms,speed),0)
      assert.equal(lifeActionTime(ms,ms,speed),lifeTiming.arrival)
      assert.equal(lifeActionTime(ms+400,ms,speed),lifeTiming.end)
    }
    assert.ok(lifeActionTime(ms/2,ms,50)<lifeActionTime(ms/2,ms,180))
  }
})
test('only a real drain shows a healing amount and crosses',()=>{
  const labels=[],crosses=[]
  const pen=new Proxy({fillText:t=>labels.push(t),fillRect:()=>crosses.push(1)},{get:(o,k)=>o[k]??(()=>{})})
  const style={lifestealColor:'rose',lifeSpeed:100,lifePower:95},p={x:0,y:10,r:36}
  lifeAction(pen,p,p,800,700,style)
  assert.deepEqual([labels,crosses],[[],[]])
  assert.ok(lifeFlow(pen,p,p,3,.9,style))
  assert.deepEqual(labels,['+3'])
  assert.equal(crosses.length,16)
})
