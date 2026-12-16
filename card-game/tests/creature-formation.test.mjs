import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/creatures/settings.ts'
import {field} from '../src/creatures/field.ts'
import {combatPlan,reflowStart} from '../src/creatures/combat.ts'
import {closeGap,fitRow} from '../src/creatures/formation.ts'
import {deathDefaults} from '../src/animation/death.ts'

test('both sides, all casualties and row sizes preserve IDs, edits and the opposite row',()=>{
  const settings=defaults(),edits={1:{face:'17',armor:77},7:{aura:true,legend:false}}
  for(const [w,h,H] of [[320,365,568],[390,641,844],[954,439,720]]){
    for(let n=1;n<=7;n++)for(const side of [0,1])for(let i=0;i<n;i++){
      const slots=field(w,H,n,settings,edits)
      const factor=fitRow(slots,w,h,H)
      for(const p of slots)p.scale*=factor
      const id=side*7+i
      const original=slots.map(p=>({...p}))
      const move=closeGap(slots,id,w,h,H)
      assert.equal(move(reflowStart),false)
      for(const t of [.25,.5,.75,1]){
        move(reflowStart+deathDefaults.reflow*t)
        const survivors=[]
        for(const [j,p] of slots.entries()){
          const start=original[j]
          assert.equal(p.id,start.id)
          assert.equal(p.s,start.s)
          if(p.id===id||Math.floor(p.id/7)!==side)assert.deepEqual(p,start)
          else{
            assert.ok(p.x>=p.r-1e-6&&p.x<=w-p.r+1e-6)
            assert.ok(p.y>=p.r-1e-6&&p.y<=h-p.r+1e-6)
            assert.ok(!survivors.length||p.x>survivors.at(-1).x)
            survivors.push(p)
          }
        }
        assert.equal(survivors.length,n-1)
        if(t===1&&survivors.length){
          assert.ok(Math.abs(survivors[0].x+survivors.at(-1).x-w)<1e-6)
          assert.ok(survivors.every(p=>Math.abs(p.y-survivors[0].y)<1e-6))
        }
      }
      move(-100)
      for(const [j,p] of slots.entries()){
        assert.equal(p.x,original[j].x)
        assert.equal(p.y,original[j].y)
        assert.ok(Math.abs(p.scale-original[j].scale)<1e-10)
      }
    }
  }
  assert.equal(edits[1].armor,77)
})
test('field clock finishes movement, holds and rewinds without a second impact',()=>{
  for(const reactionSpeed of [25,100,200]){
    const s={...defaults(),reaction:'lethal',reactionSpeed}
    const {track}=combatPlan(s,0,true)
    const sample=t=>track.sample(t*100/reactionSpeed,true)
    assert.equal(sample(.3).contact,true)
    assert.equal(sample(1.4).contact,false)
    assert.ok(sample(1.7).age>=reflowStart+deathDefaults.reflow)
    assert.ok(sample(2.4).age<0)
    const one=combatPlan(s,0,true).track
    assert.equal(one.sample(1.4*100/reactionSpeed,false).running,true)
    assert.equal(one.sample(3*100/reactionSpeed,false).running,false)
    assert.ok(one.sample(4*100/reactionSpeed,false).age>=reflowStart+deathDefaults.reflow)
  }
})
