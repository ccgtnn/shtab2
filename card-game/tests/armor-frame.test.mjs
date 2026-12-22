import {test} from 'node:test'
import assert from 'node:assert/strict'
import {armorFrame,apex,landing} from '../src/animation/armorFrame.ts'
import {ArmorGains} from '../src/animation/armorGains.ts'

test('armor keeps the previous number until the apex and settles at its original size',()=>{
  for(const [before,after] of [[0,6],[4,10],[98,104]]){
    const frame=age=>armorFrame(age,after,after-before)
    assert.equal(frame(0).lift,0)
    assert.equal(frame(apex-1).value,before)
    assert.equal(frame(apex).value,after)
    assert.ok(frame(apex).lift>frame(apex-1).lift)
    assert.ok(frame(apex).lift>frame(apex+1).lift)
    assert.equal(frame(landing).lift,0)
    assert.equal(frame(949).scale,1)
    assert.equal(frame(949).lift,0)
  }
})
test('a long frame crossing the landing plays once and reset cancels a pending impact',()=>{
  const g=new ArmorGains()
  g.add(2,3)
  g.advance(landing-1)
  assert.equal(g.takeCue(),false)
  g.advance(1000)
  assert.equal(g.takeCue(),true)
  assert.equal(g.takeCue(),false)
  g.add(2,1)
  g.advance(landing)
  g.clear()
  assert.equal(g.takeCue(),false)
})
