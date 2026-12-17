import test from 'node:test'
import assert from 'node:assert/strict'
import {Ice,icePose} from '../src/animation/ice.ts'
import {Arena} from '../src/animation/arena.ts'
const a={x:30,y:300,r:25},b={x:210,y:50,r:20}
for(const variant of ['shard','stream','snow'])test('ice '+variant+' tracks live endpoints and contacts exactly once',()=>{
  const arena=new Arena(4),ice=new Ice()
  const hp=arena.shown.slice(),hits=[]
  ice.onContact=id=>hits.push(id)
  assert.ok(ice.start(arena,0,5,variant,1,420))
  const s=ice.shot
  assert.deepEqual(icePose(a,b,0),{x:a.x,y:a.y})
  ice.advance(559,arena)
  assert.equal(hits.length,0)
  const moved={...b,x:15}
  ice.advance(1,arena)
  assert.deepEqual(icePose(a,moved,1),{x:15,y:50})
  assert.deepEqual(hits,[5])
  ice.advance(3000,arena)
  assert.equal(ice.shot,undefined)
  assert.deepEqual(hits,[5])
  assert.deepEqual(arena.shown,hp)
  assert.equal(s.variant,variant)
})
test('ice cancels on death, respects pause, skips missed frames and accepts enemy heroes',()=>{
  const arena=new Arena(4),ice=new Ice()
  let hits=0
  ice.onContact=()=>hits++
  assert.ok(!ice.start(arena,0,1,'stream',1,420))
  ice.start(arena,0,4,'shard',1,420)
  arena.paused=true
  ice.advance(2000,arena)
  assert.equal(ice.shot.elapsed,0)
  arena.paused=false
  arena.shown[4]=0
  ice.advance(600,arena)
  assert.equal(ice.shot,undefined)
  assert.equal(hits,0)
  assert.ok(ice.start(arena,arena.ownHero,arena.enemyHero,'stream',1,500))
  ice.advance(5000,arena)
  assert.equal(hits,1)
})
