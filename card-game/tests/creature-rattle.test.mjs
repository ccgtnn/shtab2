import test from 'node:test'
import assert from 'node:assert/strict'
import {cueProgress} from '../src/animation/abilityCue.ts'
import {rattleEnabled,rattlePose} from '../src/animation/rattle.ts'
import {defaults} from '../src/creatures/settings.ts'
import {combatPlan} from '../src/creatures/combat.ts'

test('rattle is opt-in and all kinds of silence suppress its cue without removing the mark',()=>{
  for(const device of ['desktop','phone']){
    const s=defaults(device)
    assert.equal(rattleEnabled(s),false)
    for(const silence of ['off','A','B','C']){
      const unit=Object.freeze({...s,rattle:true,silence,reaction:'lethal'})
      const {after}=combatPlan(unit,0)
      assert.equal(rattleEnabled(after),silence==='off')
      assert.ok(after.rattle)
      assert.equal(after.hp,0)
      assert.equal(unit.hp,s.hp)
    }
  }
})
test('cue finishes, holds, then restarts only in loop mode on the scene clock',()=>{
  const once={start:3,loop:false}
  assert.equal(cueProgress(once,2),0)
  assert.equal(cueProgress(once,5),1)
  const repeat={...once,loop:true}
  assert.equal(cueProgress(repeat,4.4),1)
  assert.ok(Math.abs(cueProgress(repeat,5)-cueProgress(once,3.2))<1e-8)
  assert.equal(rattlePose(0).opacity,0)
  assert.equal(rattlePose(1).opacity,0)
  assert.equal(rattlePose(.5).opacity,1)
  let y=0
  for(let i=0;i<=100;i++){
    const {lift,opacity}=rattlePose(i/100)
    assert.ok(lift>=y&&lift<=1&&opacity>=0&&opacity<=1)
    y=lift
  }
})
