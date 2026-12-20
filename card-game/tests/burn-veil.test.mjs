import test from 'node:test'
import assert from 'node:assert/strict'
import {beforeContact,veilContact,veilPower,veilEnd} from '../src/animation/burnVeil.ts'

test('the curtain rises into contact, then settles back to embers',()=>{
  assert.equal(veilPower(0),0)
  assert.ok(veilPower(.2)>0&&veilPower(.2)<veilPower(veilContact))
  assert.ok(veilPower(veilContact)>.9)
  assert.equal(veilPower(.6),1)
  assert.ok(veilPower(1)>0&&veilPower(1)<1)
  assert.equal(veilPower(veilEnd),0)
})
test('contact reveals HP and armor together without hiding death or later healing',()=>{
  const hit={hp:4,loss:{left:0,hp:2,armor:1}}
  assert.deepEqual(beforeContact(.3,hit,4,0),{hp:6,armor:1})
  assert.equal(beforeContact(veilContact,hit,4,0),undefined)
  assert.equal(beforeContact(.3,hit,5,0),undefined)
  assert.equal(beforeContact(.3,hit,4,2),undefined)
  assert.equal(beforeContact(.3,{...hit,hp:0},0,0),undefined)
})
