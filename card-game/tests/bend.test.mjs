import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrow, Bend, defaults } from '../src/scene/aim.ts'
import { Guide } from '../src/scene/guide.ts'

const start={x:180,y:450,r:25}
const target=x=>({x,y:90,r:20})
const path=(x,bend,options={})=>arrow(start,target(x),{...defaults,...options},360,540,bend)
const middle=p=>p.at(p.total/2)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)

for(const style of ['arc','segments','energy']){
  test(style+' mirrors smoothly through the vertical',()=>{
    const at=x=>path(x,undefined,{style})
    near(middle(at(180)).x,180)
    for(const dx of [.001,10,70,155]){
      const l=at(180-dx),r=at(180+dx)
      const left=middle(l),right=middle(r)
      near(left.x+right.x,360)
      near(left.y,right.y)
      assert.ok(right.x>(r.start.x+r.tip.x)/2)
      if(dx<1)assert.ok(right.x-left.x<.003)
    }
    const legacy=path(180,undefined,{style,dynamic:false})
    near(middle(legacy).x,180+.32*310/2)
  })
}

test('classic remains straight and dynamic control stays inside the field',()=>{
  const classic=path(315,new Bend(),{style:'classic'})
  near(classic.total,Math.hypot(classic.tip.x-classic.start.x,classic.tip.y-classic.start.y))
  const p=arrow({x:12,y:520,r:5},{x:355,y:515},{...defaults,curve:.6},360,540)
  for(let i=0;i<=100;i++){
    const {x,y}=p.at(p.total*i/100)
    assert.ok(x>=0&&x<=360&&y>=0&&y<=540)
  }
})

test('only the middle lags, with identical response at 30, 60 and 120 FPS',()=>{
  const rest=path(295)
  const samples=[30,60,120].map(fps=>{
    const bend=new Bend()
    path(65,bend)
    const first=path(295,bend)
    assert.deepEqual(first.tip,rest.tip)
    assert.ok(middle(first).x<middle(rest).x)
    for(let i=0;i<fps/5;i++)bend.advance(1000/fps,defaults.elasticity)
    const moved=path(295,bend)
    assert.deepEqual(moved.tip,rest.tip)
    assert.ok(middle(moved).x>middle(first).x)
    return middle(moved)
  })
  for(const p of samples){
    near(p.x,samples[0].x)
    near(p.y,samples[0].y)
  }
})

test('zero elasticity snaps immediately even during settling',()=>{
  const bend=new Bend()
  path(20,bend)
  path(330,bend)
  assert.ok(bend.moving)
  assert.deepEqual(middle(path(330,bend,{elasticity:0})),middle(path(330)))
  assert.ok(!bend.moving)
})

test('ending aim clears the previous gesture before the next draw',()=>{
  const guide=new Guide()
  const draw=x=>guide.draw([start],0,x?{cursor:target(x),id:-1}:undefined,()=>false,{...defaults,contour:0},360,540)
  guide.reset()
  draw(40)
  guide.advance(100,defaults)
  draw(320)
  assert.ok(guide.animating)
  draw()
  draw(180)
  assert.equal(guide.animating,false)
  draw(320)
  for(let i=0;i<60;i++){
    guide.advance(16,defaults)
    draw(320)
  }
  assert.equal(guide.animating,false)
})
