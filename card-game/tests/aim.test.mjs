import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena } from '../src/animation/arena.ts'
import { aimAt, arrow } from '../src/scene/aim.ts'
import { positions } from '../src/scene/layout.ts'

function portrait(){
  const arena=new Arena(7)
  const points=positions(375,620,7,0)
  function reflow(){
    const ids=arena.row(1)
    positions(375,620,ids.length,1).forEach((point,i)=>{points[ids[i]]=point})
  }
  reflow()
  function hitTest(pos){
    return points.findIndex(({x,y,r},i)=>arena.shown[i]>0 && Math.hypot(pos.x-x,pos.y-y)<=r)
  }
  return {arena,points,reflow,hitTest}
}

test('stationary touch follows the same enemy from staggered seven to a row of six',()=>{
  const {arena,points,reflow,hitTest}=portrait()
  arena.attack(0,7)
  const {contact,end}=arena.tracks[0].times
  arena.advance(contact)
  const finger=points[9]
  const aim=aimAt(undefined,finger,finger,hitTest,4)
  assert.equal(aim.id,9)
  assert.ok(arena.attack(2,12))
  for(let t=0;t<end;t+=4)arena.advance(16*.25)
  assert.equal(arena.tracks.length,0)
  reflow()
  assert.notEqual(hitTest(finger),9)
  const held=aimAt(aim,finger,{x:finger.x+5,y:finger.y},hitTest,4)
  const target=points[held.id]
  const {tip}=arrow(points[1],target)
  assert.ok(Math.abs(Math.hypot(tip.x-target.x,tip.y-target.y)-target.r)<1e-6)
  const release=aimAt(held,{x:finger.x+2,y:finger.y},finger,hitTest,4)
  assert.ok(arena.attack(1,release.id))
  assert.equal(arena.tracks[0].to,9)
})

test('mouse and touch can retarget or cancel after reflow',()=>{
  for(const tolerance of [1,4]){
    const {arena,points,reflow,hitTest}=portrait()
    const sample=(prev,pos)=>aimAt(prev,pos,pos,hitTest,tolerance)
    const first=sample(undefined,points[8])
    arena.attack(0,7)
    arena.advance(1000)
    reflow()
    const next=sample(first,points[11])
    assert.equal(next.id,11)
    assert.equal(sample(next,{x:100,y:310}).id,-1)
  }
})

test('a dead target never redirects to the enemy under the pointer',()=>{
  const {arena,points,reflow,hitTest}=portrait()
  const finger=points[7]
  const aim=aimAt(undefined,finger,finger,hitTest,4)
  arena.attack(0,7)
  arena.advance(1000)
  reflow()
  const release=aimAt(aim,finger,finger,()=>8,4)
  assert.equal(release.id,7)
  assert.equal(arena.attack(1,release.id),false)
  assert.ok(arena.ready(1))
})
