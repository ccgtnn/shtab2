import { Guide } from '../src/scene/guide.ts'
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


const slots=[{x:100,y:420,r:31},{x:220,y:420,r:31},{x:170,y:100,r:31}]
const ready=i=>i===2

test('all styles start on selection, use the chosen palette and transfer to the new attacker',()=>{
  const guide=new Guide()
  guide.reset()
  const layer=guide.contour
  for(const style of ['classic','arc','segments','energy']){
    for(const palette of Object.keys(palettes)){
      const settings={...defaults,style,palette}
      assert.equal(guide.draw(slots,0,undefined,ready,settings,320,560),false)
      assert.equal(layer.mode,'selected')
      assert.equal(layer.owner,0)
      assert.equal(guide.animating,style!=='classic')
      assert.ok(layer.graphics.context.instructions.some(i=>i.data.style?.color===palettes[palette].tip ||
        i.data.style?.color===palettes[palette].inner))
      guide.advance(16,settings)
      guide.draw(slots,1,undefined,ready,settings,320,560)
      assert.equal(layer.owner,1)
      assert.ok(layer.graphics.bounds.minX>155)
      guide.reset()
      assert.equal(layer.mode,'idle')
    }
  }
})

test('selection, drawing and lock share one layer that fades once on cancel',()=>{
  const guide=new Guide()
  const settings={...defaults,style:'energy'}
  const draw=(owner,aim)=>guide.draw(slots,owner,aim,ready,settings,320,560)
  draw(0,{id:0,cursor:slots[0]})
  assert.equal(guide.contour.mode,'selected')
  const graphics=guide.contour.graphics
  draw(0,{id:-1,cursor:{x:150,y:250}})
  assert.equal(guide.contour.mode,'drawing')
  guide.advance(60,settings)
  draw(0,{id:2,cursor:slots[2]})
  assert.equal(guide.contour.mode,'locked')
  assert.equal(guide.contour.graphics,graphics)
  draw(-1)
  assert.equal(guide.contour.mode,'fading')
  guide.advance(50,settings)
  draw(-1)
  assert.equal(graphics.alpha,.5)
  guide.advance(50,settings)
  assert.equal(guide.contour.mode,'idle')
  assert.equal(guide.animating,false)
})

test('zero intensity keeps one static colored ring before dragging',()=>{
  const guide=new Guide()
  guide.reset()
  const settings={...defaults,style:'energy',contour:0,palette:'emerald'}
  guide.draw(slots,0,undefined,ready,settings,320,560)
  const strokes=guide.contour.graphics.context.instructions
  assert.equal(strokes.length,1)
  assert.equal(strokes[0].data.style.color,palettes.emerald.tip)
  assert.equal(guide.animating,false)
})
