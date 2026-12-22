import test from 'node:test'
import assert from 'node:assert/strict'
import {guardMetal,guardSweep} from '../src/scene/creature/guard.ts'

test('taunt uses steel or gold only while active, suppression always hides the metal',()=>{
  for(const legend of [false,true]){
    assert.equal(guardMetal('active',legend),legend?'gold':'steel')
    for(const state of ['none','suppressed'])assert.equal(guardMetal(state,legend),undefined)
  }
})

test('the legendary reflection crosses once per cycle and rests between passes',()=>{
  assert.equal(guardSweep(.5),0)
  assert.ok(guardSweep(.1)<0&&guardSweep(.9)>0)
  assert.equal(guardSweep(1),undefined)
  assert.equal(guardSweep(3.99),undefined)
  assert.equal(guardSweep(4.5),guardSweep(.5))
})

test('the satin shield fits the portrait cache and the inner lip meets the default portrait',async()=>{
  const {shieldBox}=await import('../src/scene/creature/guardFrame.ts')
  assert.equal(shieldBox.width,-2*shieldBox.x)
  assert.equal(shieldBox.height,-2*shieldBox.y)
  assert.ok(shieldBox.width/2<=210&&shieldBox.height/2<=225)
  assert.ok(shieldBox.width*300/760*.90<=136)
  assert.ok(shieldBox.height*306/900*.90<=136)
})

test('both shield assets are matched transparent WebP frames',async()=>{
  const {readFileSync}=await import('node:fs')
  for(const name of ['steel','gold']){
    const file=readFileSync(new URL('../src/scene/creature/guard-'+name+'.webp',import.meta.url))
    assert.equal(file.toString('ascii',8,16),'WEBPVP8X')
    assert.ok(file[20]&16)
    assert.deepEqual([file.readUIntLE(24,3)+1,file.readUIntLE(27,3)+1],[456,540])
  }
})
