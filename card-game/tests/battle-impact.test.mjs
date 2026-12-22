import test from 'node:test'
import assert from 'node:assert/strict'
import {damage} from '../src/arena/impactBadge.ts'
import {impactFrame} from '../src/animation/impactFrame.ts'

test('damage cues respect contact, zero loss, pause and the original tail',()=>{
  const frame=t=>impactFrame(28,t,2,0)
  assert.equal(frame(-1),undefined)
  assert.equal(frame(510),undefined)
  assert.equal(impactFrame(28,50,0,0),undefined)
  assert.deepEqual(frame(160),frame(160))
  assert(frame(70).size>frame(0).size)
  assert(frame(480).alpha<frame(300).alpha)
  assert(frame(480).y<frame(300).y)
})
test('armor and health stay distinct on small units and large heroes',()=>{
  for(const r of [18,24,42,80])for(let t=0;t<510;t+=5){
    const {marks,size}=impactFrame(r,t,12,3)
    assert.deepEqual(marks.map(m=>m.value),[3,12])
    assert(marks[0].y+size*1.5<marks[1].y)
    assert(size<=r)
    assert.equal(impactFrame(r,t,0,5).marks[0].armor,true)
    assert.equal(impactFrame(r,t,2,0).marks[0].armor,false)
  }
})
test('a full block shows one shield without a fake damage number',()=>{
  const f=impactFrame(20,100,0,0,true)
  assert.deepEqual(f.marks,[{armor:true,value:0,y:0}])
  assert.equal(impactFrame(20,510,0,0,true),undefined)
})
test('divine shield absorbs hits without drawing a second badge',()=>{
  const p={x:50,y:80,r:24}
  const loss={block:'divine',armor:0,hp:0,left:0,poison:false}
  const pen={save:()=>assert.fail('unexpected badge')}
  for(const style of ['strike','spell','storm'])for(const age of [0,100,400])
    damage(pen,p,5,age,style,loss)
})
