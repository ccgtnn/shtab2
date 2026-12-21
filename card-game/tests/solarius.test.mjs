import {originals} from '../src/release/library.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {editedCard} from '../src/domain/edits.ts'
import {solarFrame} from '../src/animation/solarius.ts'
import {impact} from '../src/animation/summon.ts'

const sun=editedCard('VB-B2000116',originals)
test('Solarius respects manual visuals and independent sound',()=>{
  const sample=(visual)=>solarFrame({...sun,profile:{summon:{visual,sound:'off'}}},.5)
  assert.ok(solarFrame(sun,.5))
  assert.ok(sample(undefined))
  for(const visual of ['A','B','C','D','E','F','M','off'])assert.equal(sample(visual),undefined)
  assert.equal(solarFrame({...sun,cardId:'other'},.5),undefined)
})
test('solar wings open before contact and vanish at the end',()=>{
  const frame=t=>solarFrame(sun,t)
  assert.equal(frame(0),undefined)
  assert.equal(frame(1),undefined)
  assert.equal(frame(.5).open,1)
  assert.equal(frame(.5).wave,0)
  assert.equal(frame(impact.A).flash,1)
  assert.ok(frame(.9).wave>0)
  assert.deepEqual(frame(.45),frame(.45))
})
