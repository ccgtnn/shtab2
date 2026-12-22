import test from 'node:test'
import assert from 'node:assert/strict'
import {shieldContact,shellRadius,shellWave,fragment} from '../src/animation/shieldImpact.ts'

test('strike and counter dent opposite faces, spell uses the incoming projectile',()=>{
  const hit={to:7,from:0,direct:{block:'divine'},reply:{block:'divine'}}
  const normal={nx:0,ny:-1,age:38},p={x:30,y:40}
  assert.equal(shieldContact(7,p,hit,normal)?.angle,Math.PI/2)
  assert.equal(shieldContact(0,p,hit,normal)?.angle,-Math.PI/2)
  assert.equal(shieldContact(1,p,hit,normal),undefined)
  assert.equal(shieldContact(7,p,hit,{...normal,age:-1}),undefined)
  const spell={age:16,hit:{direct:hit.direct,pulse:{origin:{x:72,y:40}}}}
  assert.deepEqual(shieldContact(7,p,undefined,undefined,spell),{angle:0,age:16})
  spell.hit.direct.block='barrier'
  assert.equal(shieldContact(7,p,undefined,undefined,spell),undefined)
})
test('compression is local, wave reaches the far side before the last pieces detach',()=>{
  assert.equal(shellRadius(0,0),113)
  assert.ok(shellRadius(0,.1)<90)
  assert.ok(shellRadius(Math.PI,.1)>112)
  assert.equal(shellRadius(0,.32),113)
  assert.equal(shellWave(0),0)
  assert.equal(shellWave(.38),Math.PI)
  assert.ok(fragment(0,.28).travel>0)
  assert.equal(fragment(12,.28).travel,0)
  for(let i=0;i<24;i++){
    assert.equal(fragment(i,1).opacity,0)
    assert.deepEqual(fragment(i,.52),fragment(i,.52))
  }
})
