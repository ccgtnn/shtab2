import test from 'node:test'
import assert from 'node:assert/strict'
import {lifeFlight} from '../src/animation/lifeFlight.ts'
import {lifeTiming,lifeDelay} from '../src/animation/lifeTiming.ts'

test('drain reaches either hero exactly when healing is applied at all speeds',()=>{
  for(const speed of [50,100,180]){
    const end=lifeDelay(speed)*speed/100000
    assert.equal(lifeFlight(end-.001,300).head<1,true)
    assert.ok(Math.abs(lifeFlight(end,300).head-1)<1e-9)
  }
})
test('the trail stays behind its head and collapses even for adjacent portraits',()=>{
  for(const distance of [0,15,230,900]){
    let previous=0
    for(let i=0;i<=100;i++){
      const {head,tail,bend}=lifeFlight(lifeTiming.arrival*i/100,distance)
      assert.ok(head>=previous&&head<=1&&tail>=0&&tail<=head)
      assert.ok(bend<=distance*.3)
      previous=head
    }
    assert.equal(lifeFlight(lifeTiming.arrival,distance).tail,1)
  }
})

test('scatter keeps six smaller drops behind the lead and converges at the hero',()=>{
  for(const distance of [0,120,600]){
    const drops=lifeFlight(.32,distance).drops
    assert.equal(drops.length,7)
    drops.forEach(({x,y,r},i)=>{
      assert.ok(Number.isFinite(x+y+r)&&r>0)
      if(i)assert.ok(x<=drops[i-1].x&&r<drops[i-1].r)
    })
    for(const drop of lifeFlight(lifeTiming.arrival,distance).drops){
      assert.ok(Math.abs(drop.x-distance)<1e-8&&Math.abs(drop.y)<1e-8)
    }
  }
})
