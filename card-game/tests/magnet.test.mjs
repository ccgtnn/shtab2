import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aimAt, attachment, defaults, directionAt, rim } from '../src/scene/aim.ts'
import { Guide } from '../src/scene/guide.ts'
import { positions } from '../src/scene/layout.ts'

const slots=[{x:150,y:440,r:40},{x:150,y:150,r:40}]
const target=rim(slots[1])
const sample=(previous,p)=>aimAt(previous,p,p,
  q=>Math.hypot(q.x-target.x,q.y-target.y)<=40?1:-1,4,slots,0)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)

for(const style of ['classic','arc','segments','energy']){
  test(style+' slides on the available rim, even between hit tests',()=>{
    const guide=new Guide()
    guide.reset()
    let aim,prev
    for(let i=0;i<=(style==='classic'?360:180);i++){
      const x=Math.cos(i*Math.PI/180),y=Math.sin(i*Math.PI/180)
      aim=sample(aim,{x:target.x+20*x,y:target.y+20*y})
      assert.equal(aim.id,1)
      guide.advance(8,defaults)
      assert.ok(guide.draw(slots,0,aim,id=>id===1,{...defaults,style},300,600))
      const tip=guide.shape.tip
      near(tip.x,target.x+target.r*x)
      near(tip.y,target.y+target.r*y)
      assert.ok(guide.head.bounds.width>0 && guide.head.alpha>0)
      for(const point of [tip,guide.shape.axis,guide.shape.base])
        assert.ok(Object.values(point).every(Number.isFinite))
      if(prev)assert.ok(Math.hypot(tip.x-prev.x,tip.y-prev.y)<1)
      prev=tip
    }
  })
}

test('centre jitter retains the last angle, cancellation and exit clear it',()=>{
  const right=sample(undefined,{x:target.x+20,y:target.y})
  const jitter=sample(sample(right,target),{x:target.x-2,y:target.y+2})
  assert.deepEqual(jitter.direction,{x:1,y:0})
  const outside=sample(jitter,{x:target.x+50,y:target.y})
  assert.equal(outside.id,-1)
  assert.equal(outside.direction,undefined)
  for(const prior of [outside,undefined])
    assert.deepEqual(sample(prior,target).direction,{x:0,y:1})
  assert.deepEqual(directionAt(target,target,target),{x:0,y:1})
})

test('stationary touch preserves the attachment angle after 7 to 6 reflow',()=>{
  const points=[...positions(375,620,7,0),...positions(375,620,7,1)]
  const old=rim(points[9])
  const finger={x:old.x+12,y:old.y+9}
  const aim=aimAt(undefined,finger,finger,()=>9,4,points,1)
  const guide=new Guide()
  const draw=a=>guide.draw(points,1,a,id=>id===9,defaults,375,620)
  draw(aim)
  points.splice(8,6,...positions(375,620,6,1))
  const held=aimAt(aim,finger,{x:0,y:0},()=>assert.fail('unexpected retarget'),4,points,1)
  draw(held)
  const moved=rim(points[9])
  assert.notEqual(moved.r,old.r)
  const expected=attachment(moved,{x:.8,y:.6})
  near(guide.shape.tip.x,expected.x)
  near(guide.shape.tip.y,expected.y)
})
