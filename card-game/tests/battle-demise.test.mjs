import test from 'node:test'
import assert from 'node:assert/strict'
import {fatalEffect,front,ember} from '../src/animation/fatalEffect.ts'

test('fatal cue follows this victim’s contact and actual poison outcome',()=>{
  const effect=pulse=>fatalEffect(undefined,'A',false,pulse)
  assert.equal(effect(),undefined)
  assert.equal(effect({kind:'fire'}),'fire')
  assert.equal(effect({kind:'wave',frost:true}),'ice')
  assert.equal(effect({kind:'wave'}),undefined)
  for(const spell of ['bolt','judgment','tempest',undefined])
    assert.equal(effect({kind:'bolt',storm:{spell}}),'storm')
  assert.equal(effect({kind:'bolt',storm:{spell:'spark'}}),undefined)
  assert.equal(effect({kind:'bolt'}),undefined)
  assert.equal(fatalEffect(undefined,'A',true),'poison')
})

test('specific visuals and workshop alternatives take precedence over automatic cues',()=>{
  for(const visual of ['off','A','B','C'])
    assert.equal(fatalEffect(visual,'A',true),undefined)
  for(const style of ['B','C'])
    assert.equal(fatalEffect(undefined,style,false,{kind:'fire'}),undefined)
})

test('burn and corrosion cover the full portrait in opposite directions without frame state',()=>{
  for(const poison of [false,true]){
    const sign=poison?-1:1
    for(let x=-224;x<=224;x+=8){
      assert(front(x,0,poison)*sign>224)
      assert(front(x,1,poison)*sign< -224)
    }
    for(let i=0;i<24;i++){
      const a=ember(i,.55,poison)
      assert.deepEqual(a,ember(i,.55,poison))
      assert.equal(ember(i,1,poison).alpha,0)
      assert(Math.abs(a.x)<200&&a.alpha>=0&&a.alpha<=1)
    }
  }
})
