import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,chains} from '../src/creatures/settings.ts'
import {combatPlan,reflowStart,returnProgress} from '../src/creatures/combat.ts'

test('rebirth preview is opt-in, lethal only and suppressed by all chains',()=>{
  const unit={...defaults(),reaction:'lethal',rebirth:true}
  assert.ok(combatPlan(unit,0).returns)
  for(const silence of Object.keys(chains))
    assert.equal(combatPlan({...unit,silence},0,true).returns,false)
  assert.equal(combatPlan({...unit,rebirth:false},0).returns,false)
  assert.equal(combatPlan({...unit,reaction:'damage'},0).returns,false)
})

test('preview keeps the same slot profile and allows the whole return before the next hit',()=>{
  assert.equal(returnProgress(reflowStart),0)
  for(const speed of [25,100,200]){
    const s=Object.freeze({...defaults(),reactionSpeed:speed,hp:7,armor:3,rattle:true,rebirth:true,reaction:'lethal'})
    const {before,after,track}=combatPlan(s,0,true)
    assert.deepEqual([before.hp,before.armor,after.hp,after.armor],[7,3,0,0])
    const frame=t=>track.sample(t*100/speed,true)
    assert.ok(frame(.3).contact)
    const t=returnProgress(frame(1.8).age)
    assert.ok(t>0&&t<1)
    assert.equal(returnProgress(frame(2.6).age),1)
    assert.equal(frame(2.7).contact,false)
    assert.equal(frame(2.92).stats.hp,7)
    assert.equal(frame(3.22).contact,true)
    const once=combatPlan(s,0).track.sample(4*100/speed,false)
    assert.equal(once.running,false)
    assert.equal(returnProgress(once.age),1)
    assert.deepEqual([s.hp,s.armor,s.rattle,s.rebirth],[7,3,true,true])
  }
})
