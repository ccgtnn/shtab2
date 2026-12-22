import test from 'node:test'
import assert from 'node:assert/strict'
import {shieldContact} from '../src/animation/shieldImpact.ts'
import {barrierWave,projectCell} from '../src/animation/barrierWave.ts'
import {damage} from '../src/arena/impactBadge.ts'

test('barrier reacts to each contact and leaves the divine shield untouched',()=>{
  const p={x:100,y:200},hit={to:3,from:0,direct:{block:'barrier'},reply:{block:'barrier'}}
  const m={nx:0,ny:-1,age:33}
  assert.equal(shieldContact(3,p,hit,m),undefined)
  assert.equal(shieldContact(3,p,hit,m,undefined,'barrier').angle,Math.PI/2)
  assert.equal(shieldContact(0,p,hit,m,undefined,'barrier').angle,-Math.PI/2)
  const spell={age:12,hit:{direct:hit.direct,pulse:{origin:{x:100,y:0}}}}
  assert.deepEqual(shieldContact(3,p,undefined,undefined,spell,'barrier'),{angle:-Math.PI/2,age:12})
  damage({save:()=>assert.fail('duplicate badge')},{...p,r:30},3,33,'spell',hit.direct)
})
test('a wave crosses the projected dome and fades on the shared clock',()=>{
  assert.equal(barrierWave(-1),undefined)
  assert.equal(barrierWave(450),undefined)
  assert.equal(barrierWave(0).x,118)
  assert.ok(barrierWave(260).x<0)
  assert.ok(barrierWave(400).alpha<barrierWave(130).alpha)
  assert.deepEqual(barrierWave(80),barrierWave(80))
  for(let x=-140;x<=140;x+=10)for(let y=-140;y<=140;y+=10){
    const v=projectCell(x,y)
    assert.ok(Math.hypot(v.x,v.y)<=118.000001)
  }
})
