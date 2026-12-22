import test from 'node:test'
import assert from 'node:assert/strict'
import {UnitArmor} from '../src/animation/unitArmor.ts'

test('only the shield moves, switching digits once at the sound cue',()=>{
  const a=new UnitArmor()
  a.seed(4,2)
  assert.equal(a.sample(4,2,0),undefined)
  assert.equal(a.sample(4,5,10).value,2)
  assert.ok(a.sample(4,5,10.07).angle)
  assert.equal(a.takeCue(),false)
  assert.equal(a.sample(4,5,10.14).value,5)
  assert.equal(a.takeCue(),true)
  a.sample(4,5,10.2)
  assert.equal(a.takeCue(),false)
  assert.equal(a.sample(4,5,10.5),undefined)
})
test('first armor and simultaneous gains share a cue, damage and reset cancel pending motion',()=>{
  const a=new UnitArmor()
  for(const id of [2,3]){
    a.sample(id,3,0)
    a.sample(id,3,.18)
  }
  assert.ok(a.takeCue())
  assert.equal(a.takeCue(),false)
  a.sample(3,6,.19)
  assert.equal(a.sample(3,4,.2),undefined)
  a.sample(2,8,.2)
  a.clear()
  a.seed(2,8)
  assert.equal(a.sample(2,8,.45),undefined)
  assert.equal(a.takeCue(),false)
})
test('a late frame plays once, rapid gains start from the displayed number',()=>{
  const a=new UnitArmor()
  a.seed(1,2)
  a.sample(1,4,1)
  assert.equal(a.sample(1,6,1.05).value,2)
  assert.equal(a.sample(1,6,2),undefined)
  assert.ok(a.takeCue())
  assert.equal(a.sample(1,6,3),undefined)
  assert.equal(a.takeCue(),false)
})
