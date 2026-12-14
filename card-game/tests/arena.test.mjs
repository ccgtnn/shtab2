import { test } from 'node:test'
import assert from 'node:assert/strict'
import { positions } from '../src/scene/layout.ts'
import { Arena } from '../src/animation/arena.ts'

test('portrait splits only at seven and keeps left-to-right order',()=>{
 for(const [w,h] of [[320,550],[367,580],[412,700],[1200,560]])for(let n=1;n<=7;n++){
  const points=positions(w,h,n,0)
  assert.equal(new Set(points.map(p=>p.y)).size,n===7&&w<h?2:1)
  points.forEach(({x,y,r},i)=>{
    assert.ok(x>=r && x<=w-r && y>h/2 && y+r<=h)
    if(i)assert.ok(x>points[i-1].x)
    for(const p of points.slice(0,i))assert.ok(Math.hypot(x-p.x,y-p.y)>=2*r)
  })
 }
})
test('five attacks accept independent input and hit once even if a frame skips contact',()=>{
 const a=new Arena(7)
 for(let i=0;i<5;i++)assert.ok(a.attack(i,7+i))
 assert.equal(a.attack(0,12),false)
 assert.equal(a.attack(5,8),false)
 assert.equal(a.advance(229).length,0)
 assert.equal(a.advance(30).length,5)
 assert.equal(a.advance(246).length,0)
 assert.ok(a.attack(5,8))
 assert.equal(a.advance(1000).length,1)
 assert.equal(a.tracks.length,0)
})
test('dead targets stay visible until contact and cannot be selected again',()=>{
 const a=new Arena(2)
 assert.equal(a.attack(2,0),false)
 assert.ok(a.attack(0,2))
 assert.equal(a.shown[2],2)
 assert.equal(a.advance(260).length,1)
 assert.equal(a.shown[2],0)
 a.advance(600)
 assert.equal(a.attack(1,2),false)
})

test('dead slots disappear without renumbering survivors',()=>{
 const a=new Arena(7)
 a.attack(0,7)
 assert.equal(a.row(1).length,7)
 a.advance(260)
 assert.deepEqual(a.row(1),[8,9,10,11,12,13])
})

import { arrow } from '../src/scene/aim.ts'
test('aim starts outside attacker and ends at the edge of the target',()=>{
 const origin={x:30,y:100,r:20}
 assert.equal(arrow(origin,origin),null)
 assert.equal(arrow(origin,{x:31,y:100}),null)
 const up=arrow(origin,{x:30,y:0,r:15})
 assert.equal(up.start.y,80)
 assert.equal(up.tip.y,15)
 assert.equal(up.left.y,up.right.y)
 assert.ok(up.left.x<30 && up.right.x>30)
 const diagonal=arrow(origin,{x:90,y:20})
 assert.deepEqual(diagonal.tip,{x:90,y:20})
})
test('hero contact is simultaneous with independent combat and material never changes damage',()=>{
 for(const material of ['flesh','metal','stone','shield']){
  const a=new Arena(3), h=a.enemyHero
  assert.deepEqual(a.shown.slice(h),[30,30])
  assert.ok(!a.attack(0,a.ownHero))
  assert.ok(a.attack(0,h,undefined,material))
  assert.ok(!a.attack(2,h))
  assert.ok(a.attack(1,3,undefined,material))
  assert.equal(a.shown[h],30)
  assert.deepEqual(a.advance(230).map(t=>t.material),[material,material])
  assert.deepEqual(a.shown,[4,3,4,0,5,5,28,30])
  assert.equal(a.advance(1000).length,0)
  assert.ok(!a.canTarget(3))
 }
})
test('lethal hero contact ends play even with unused allies',()=>{
 const a=new Arena(2)
 for(let i=0;i<15;i++){
  assert.ok(a.attack(i%2,a.enemyHero))
  a.advance(1000)
  if(i%2)a.nextRound()
 }
 assert.equal(a.shown[a.enemyHero],0)
 assert.ok(a.finished)
 assert.ok(!a.attack(1,3))
 assert.ok(!a.canTarget(a.enemyHero))
 a.reset()
 assert.ok(a.canTarget(a.enemyHero))
})
