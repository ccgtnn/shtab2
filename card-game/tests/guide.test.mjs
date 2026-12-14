import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrow, defaults } from '../src/scene/aim.ts'
import { Guide } from '../src/scene/guide.ts'
import { heroes, positions } from '../src/scene/layout.ts'

const origin={x:160,y:300,r:20}
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`)

for(const style of ['classic','arc','segments','energy']){
  const settings={...defaults,style}
  test(style+' clips both rims and aligns the head with the final tangent',()=>{
    for(const [x,y] of [[160,50],[160,500],[20,300],[310,300],[25,100],[295,465],[160,255]]){
      const target={x,y,r:15}
      const p=arrow(origin,target,settings,320)
      near(distance(p.tip,target),target.r)
      near(distance(p.start,origin),origin.r)
      const prior=p.at(p.total-.001)
      const dot=(p.tip.x-prior.x)*p.axis.dx+(p.tip.y-prior.y)*p.axis.dy
      near(dot/distance(p.tip,prior),1)
      near((p.tip.x-p.base.x)*p.axis.dy-(p.tip.y-p.base.y)*p.axis.dx,0)
      assert.ok((p.tip.x-p.base.x)*p.axis.dx+(p.tip.y-p.base.y)*p.axis.dy>0)
      for(const point of [p.left,p.right,p.base,p.at(0),p.at(p.total/2),p.at(p.total)])
        assert.ok(Object.values(point).every(Number.isFinite))
      if(style==='classic'||x===origin.x)near(p.total,distance(p.start,p.tip))
      else assert.ok(p.total>distance(p.start,p.tip))
    }
    for(const d of [0,.001,20,44.99])assert.equal(arrow(origin,{...origin,y:300+d,r:15},settings),null)
  })

  test(style+' draws without an attack, follows a surviving ID and stops after fade',()=>{
    const guide=new Guide()
    guide.reset()
    const points=[...positions(375,620,7,0),...positions(375,620,7,1)]
    const aim={id:9,cursor:points[9],screen:points[9]}
    const draw=()=>guide.draw(points,1,aim,i=>i>7,settings,375)
    assert.ok(draw())
    assert.ok(guide.animating)
    guide.advance(100,settings)
    const before=guide.shaft.bounds.maxY
    points.splice(8,6,...positions(375,620,6,1))
    assert.ok(draw())
    assert.notEqual(guide.shaft.bounds.maxY,before)
    assert.ok(Number.isFinite(guide.shaft.bounds.width))
    guide.draw(points,-1,undefined,()=>false,settings,375)
    guide.advance(50,settings)
    assert.ok(guide.shaft.alpha>0 && guide.shaft.alpha<1)
    guide.advance(50,settings)
    assert.equal(guide.animating,false)
    draw()
    guide.reset()
    assert.equal(guide.animating,false)
    assert.equal(guide.shaft.alpha,0)
  })
}

test('chevron positions are equally spaced along a strongly bent path',()=>{
  const path=arrow(origin,{x:295,y:20},{...defaults,style:'segments',curve:.6})
  const step=path.shaft/path.count
  for(let i=0;i<path.count;i++){
    let length=0, prev=path.at(step*i)
    for(let k=1;k<=10;k++){
      const next=path.at(step*(i+k/10))
      length+=distance(next,prev)
      prev=next
    }
    assert.ok(Math.abs(length-step)<step*.01)
  }
})

test('all four styles lock onto the hero above each formation',()=>{
  for(const [w,h] of [[320,475],[390,690],[1200,560]])for(let n=1;n<=7;n++){
    const points=[...positions(w,h,n,0),...positions(w,h,n,1),...heroes(w,h)]
    const id=2*n, cursor=points[id]
    for(const p of points.slice(n,id))assert.ok(distance(cursor,p)>cursor.r+p.r)
    for(const style of ['classic','arc','segments','energy']){
      const guide=new Guide()
      assert.ok(guide.draw(points,0,{id,cursor,screen:cursor},i=>i===id,{...defaults,style},w,h))
      assert.ok(Number.isFinite(guide.shaft.bounds.width))
    }
  }
})
