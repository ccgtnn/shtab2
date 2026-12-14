import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena } from '../src/animation/arena.ts'
import { presets } from '../src/animation/presets.ts'
import { motion } from '../src/animation/motion.ts'

const a={x:53,y:425,r:31}, b={x:252,y:175,r:45}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const near=(x,y)=>assert.ok(Math.abs(x-y)<.0001,`${x} != ${y}`)

for(const [name,expected] of Object.entries({
  light:[65,95,25,170],medium:[100,130,45,230],heavy:[145,155,65,300],
})){
  const p=presets[name]
  test(name+' reaches the rim, freezes, recoils and settles continuously',()=>{
    const arena=new Arena(2)
    arena.attack(0,3,p)
    const hit=arena.tracks[0]
    const {contact,bounce,release}=hit.times
    assert.deepEqual([p.windup,contact-p.windup,bounce-contact,release-bounce],expected)
    const at=elapsed=>motion(a,b,{...hit,elapsed})
    const loaded=at(p.windup).attacker
    assert.ok(loaded.scale>1 && distance(loaded,b)>distance(a,b))
    const touch=at(contact)
    near(distance(touch.attacker,touch.target),a.r+b.r)
    near(distance(touch.attacker,touch.point),a.r)
    near(distance(touch.target,touch.point),b.r)
    assert.deepEqual(at(bounce).attacker,touch.attacker)
    assert.deepEqual(at(bounce).target,touch.target)
    assert.ok(distance(at(bounce+p.recovery*.2).target,a)>distance(a,b))
    assert.ok(distance(at(bounce+p.recovery*.72).attacker,b)>distance(a,b))
    for(const edge of [p.windup,contact,bounce,bounce+p.recovery*.72,release]){
      const before=at(edge-1e-6), after=at(edge+1e-6)
      for(const part of ['attacker','target']){
        for(const key in before[part])near(before[part][key],after[part][key])
      }
    }
    const rest=at(release)
    near(distance(rest.attacker,a),0)
    near(distance(rest.target,b),0)
    near(rest.attacker.angle,0)
    near(rest.attacker.scale,1)
    near(rest.shake,0)
  })
  test(name+' emits one contact across a skipped frame and cleans up',()=>{
    const arena=new Arena(2)
    arena.attack(0,3,p)
    const {contact,end}=arena.tracks[0].times
    const dashes=[]
    arena.advance(p.windup-1,h=>dashes.push(h))
    arena.advance(p.dash,h=>dashes.push(h))
    assert.equal(dashes.length,1)
    assert.equal(arena.shown[3],5)
    assert.equal(arena.advance(p.stop+2).length,1)
    assert.deepEqual(arena.shown,[3,4,2,3,30,30])
    assert.equal(arena.advance(end-contact).length,0)
    assert.equal(arena.tracks.length,0)
  })
}

test('local hitstop leaves other tracks running and edits affect future attacks only',()=>{
  const arena=new Arena(3)
  const settings={...presets.light}
  arena.attack(0,4,settings)
  Object.assign(settings,presets.heavy)
  arena.attack(1,5,settings)
  const [light,heavy]=arena.tracks
  assert.deepEqual(arena.advance(160),[light])
  const before=motion(a,b,heavy).attacker
  arena.advance(25)
  assert.ok(distance(before,motion(a,b,heavy).attacker)>0)
  assert.equal(light.params.sparks,presets.light.sparks)
  assert.deepEqual(arena.advance(115),[heavy])
  arena.advance(55)
  assert.equal(arena.tracks.length,2)
  assert.ok(arena.attack(2,4))
  assert.equal(arena.advance(5000).length,1)
  assert.equal(arena.tracks.length,0)
})

test('pause freezes input and elapsed time, reset drops active and decorative tracks',()=>{
  const arena=new Arena(3)
  for(let i=0;i<20;i++){
    arena.attack(0,3,presets.light)
    arena.advance(400)
    arena.attack(1,4)
    arena.advance(20)
    arena.paused=true
    assert.equal(arena.attack(2,5),false)
    assert.deepEqual(arena.advance(1000),[])
    assert.deepEqual(arena.tracks.map(h=>h.elapsed),[420,20])
    arena.reset()
    assert.equal(arena.paused,false)
    assert.ok(arena.ready(0))
    assert.equal(arena.shown[3],2)
    assert.equal(arena.tracks.length,0)
    assert.deepEqual(arena.advance(1000),[])
  }
})
