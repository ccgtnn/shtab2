import test from 'node:test'
import assert from 'node:assert/strict'
import {meteorFrame,stormView,iceFront,conductor} from '../src/animation/spellAtmosphere.ts'
import {fireTiming} from '../src/animation/firePath.ts'

test('meteor shadow leads the rock and fragments only appear after contact',()=>{
  assert.equal(meteorFrame(0,0,-1).shade,0)
  assert.ok(meteorFrame(300,575,-1).shade>meteorFrame(300,0,-1).shade)
  assert.equal(meteorFrame(300,610,-1).blast,0)
  assert.equal(meteorFrame(300,620,0).blast,1)
  assert.equal(meteorFrame(300,620,fireTiming.meteor.tail).fade,0)
  assert.deepEqual(meteorFrame(300,620,184),meteorFrame(300,620,184))
})
test('storm and wave follow mirrored rows, including all seven staggered positions',()=>{
  for(const h of [768,844])for(let n=1;n<=7;n++){
    const row=Array.from({length:n},(_,i)=>({x:40+i*43,y:231+(n===7?i%2*21:0),r:20}))
    const hero={x:168,y:75,r:39}
    const flip=p=>({...p,y:h-p.y})
    const a=stormView(hero,row,h),b=stormView(flip(hero),row.map(flip),h)
    assert.equal(a.flip,false);assert.equal(b.flip,true)
    assert.deepEqual(a.row,b.row);assert.deepEqual(a.hero,b.hero)
    for(const p of row){
      const start={x:180,y:h/2}
      assert.deepEqual(iceFront(start,p,1),{x:p.x,y:p.y})
      assert.ok(iceFront(start,p,1.5).y<p.y-p.r)
      assert.ok(iceFront(start,flip(p),1.5).y>flip(p).y+p.r)
      assert.equal(iceFront(start,p,.6).y+iceFront(start,flip(p),.6).y,h)
    }
  }
})
test('branching lightning never outruns the head or moves the endpoints',()=>{
  for(const reach of [0,.45,1]){
    assert.deepEqual(conductor(0,reach,7,84),{along:0,across:0})
    assert.deepEqual(conductor(1,reach,7,84),{along:reach,across:0})
    for(let i=0;i<=24;i++){
      const pt=conductor(i/24,reach,7,84)
      assert.ok(pt.along<=reach&&Math.abs(pt.across)<=1)
      assert.deepEqual(pt,conductor(i/24,reach,7,84))
    }
  }
})
