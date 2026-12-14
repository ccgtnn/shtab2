import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crestAt, crests, cycle, sparkAt, sparkLimit } from '../src/animation/energy.ts'

test('three evenly spaced crests travel toward the tip and repeat without frame state',()=>{
  assert.equal(crests,3)
  for(let i=0;i<crests;i++){
    const t=crestAt(cycle(0),i)
    assert.equal(t,i/crests)
    assert.ok(crestAt(cycle(.1),i)>t)
    assert.equal(crestAt(cycle(2),i),t)
  }
})

test('sparks leave a passing crest and fade before recycling inside the shaft',()=>{
  assert.ok(sparkLimit>0 && sparkLimit<=12)
  for(let i=0;i<sparkLimit;i++){
    let cycles=0
    for(let j=0;j<100;j++){
      const beat=j/100
      const p=sparkAt(beat,i),next=sparkAt(beat+.01,i)
      assert.ok(p.t>=0 && p.t<=1 && p.alpha>=0 && p.alpha<=1)
      if(next.t<p.t){
        cycles++
        assert.ok(p.alpha<.002 && next.alpha<.002)
        assert.ok(Math.abs(next.drift)<Math.abs(p.drift))
        assert.ok([0,1,2].some(k=>Math.abs(crestAt(beat+.01,k)-next.t)<.004))
      }
    }
    assert.equal(cycles,1)
  }
})
