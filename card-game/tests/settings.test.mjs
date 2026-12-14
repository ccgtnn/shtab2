import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/scene/aim.ts'
import {presets,particleCount} from '../src/animation/presets.ts'
import {createSettings} from '../src/settings.ts'
import {Guide} from '../src/scene/guide.ts'

test('impact counts include both limits and stay independent of aim and other weights',()=>{
  assert.deepEqual([-1,0,1,31.7,64,65].map(particleCount),[0,0,1,31,64,64])
  const state=createSettings()
  state.settings.light.sparks=0
  state.settings.heavy.sparks=64
  state.style.layer='above'
  state.style.particles=false
  state.resetImpact('light')
  assert.equal(state.settings.light.sparks,presets.light.sparks)
  assert.equal(state.style.layer,'above')
  assert.equal(state.style.particles,false)
  state.resetAim()
  assert.equal(state.style.layer,'portraits')
  assert.equal(state.settings.heavy.sparks,64)
  assert.equal(state.settings.medium.sparks,presets.medium.sparks)
})

test('switching layers on a locked arrow keeps the same target for A–D',()=>{
  const points=[{x:120,y:350,r:30},{x:150,y:65,r:32}]
  const aim={id:1,cursor:points[1],screen:points[1]}
  for(const style of ['classic','arc','segments','energy']){
    const guide=new Guide()
    for(const layer of ['portraits','above','under','portraits']){
      const settings={...defaults,style,layer}
      assert.ok(guide.draw(points,0,aim,i=>i===1,settings,320,420))
      for(const moving of [false,true]){
        const unit=moving?1:.2
        const stats=guide.statsDepth(unit,layer)
        if(layer==='under')assert.ok(guide.shaft.zIndex<unit)
        else for(const part of [guide.shaft,guide.head]){
          assert.ok(part.zIndex>unit)
          assert.equal(part.zIndex<stats,layer==='portraits')
        }
      }
    }
  }
})
