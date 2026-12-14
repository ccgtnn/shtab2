import { test } from 'node:test'
import assert from 'node:assert/strict'
import { palettes } from '../src/animation/energy.ts'
import { Contour, fadeMs, streamPoint } from '../src/animation/contour.ts'
import { approach, arrow, Bend, defaults } from '../src/scene/aim.ts'

test('eight complete palettes with scarlet selected by default',()=>{
  assert.equal(defaults.palette,'scarlet')
  assert.equal(defaults.contour,100)
  assert.deepEqual(Object.keys(palettes),['scarlet','blue','ice','pearl','gold','violet','emerald','pink'])
  for(const c of Object.values(palettes)){
    assert.ok(c.name.length>0)
    for(const key of ['core','inner','halo','thread','spark','tip'])
      assert.ok(Number.isInteger(c[key]) && c[key]>=0 && c[key]<=0xffffff)
  }
})

test('both streams meet the actual exit of straight, free and trimmed curves',()=>{
  const source={x:100,y:420,r:31}, target={x:230,y:145,r:42}
  for(const path of [
    arrow(source,target),
    arrow(source,{x:160,y:170},defaults),
    approach(source,target,{x:-1,y:0},defaults,360,560,new Bend()),
  ]){
    const exit=path.start
    for(const side of [-1,1]){
      const near=streamPoint(source,exit,side,.99999)
      assert.ok(Math.hypot(near.x-exit.x,near.y-exit.y)<.01)
      assert.deepEqual(streamPoint(source,exit,side,1),exit)
    }
  }
})

test('release fades once, new aim restores the contour, reset stops it',()=>{
  const f=new Contour()
  assert.ok(fadeMs>=100&&fadeMs<=180)
  assert.equal(f.visible,false)
  f.setActive(true)
  f.advance(500)
  assert.equal(f.alpha,1)
  f.setActive(false)
  f.advance(fadeMs/2)
  assert.equal(f.alpha,.5)
  f.setActive(false)
  f.advance(fadeMs/2)
  assert.equal(f.alpha,0)
  assert.equal(f.visible,false)
  f.setActive(true)
  f.setActive(false)
  f.advance(40)
  f.setActive(true)
  assert.equal(f.alpha,1)
  f.reset()
  assert.equal(f.alpha,0)
  assert.equal(f.visible,false)
})
