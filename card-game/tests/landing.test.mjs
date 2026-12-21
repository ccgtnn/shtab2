import test from 'node:test'
import assert from 'node:assert/strict'
import {landingFrame,landingSound,recoil} from '../src/animation/landing.ts'
import {impact} from '../src/animation/summon.ts'

const unit={kind:'creature',cost:9}
const frame=(cost,t=impact.A)=>landingFrame({...unit,cost},t)
test('printed cost sets weight without moving contact or leaving a residual transform',()=>{
  for(const [cost,mass] of [0,0,0,1,1,1,2,2,2,3,3].entries()){
    assert.equal(frame(cost).mass,mass)
    assert.equal(frame(cost).lift,0)
    assert.equal(frame(cost).u,0)
    assert.equal(frame(cost,.5).shake,0)
    assert.equal(frame(cost,1),undefined)
    assert.ok(frame(cost,.4).lift>0)
  }
  assert.ok(frame(9,.44).lift>frame(1,.44).lift)
  assert.ok(frame(9,.76).shake!==0)
  assert.equal(frame(8,.76).shake,0)
})
test('neighbour deflection is local, mirrored and transient',()=>{
  const f=frame(8,.79)
  assert.ok(recoil(f,2)>0)
  assert.equal(recoil(f,2),-recoil(f,-2))
  assert.equal(recoil(f,4),0)
  assert.equal(recoil(frame(8,.4),2),0)
  assert.equal(recoil(frame(1,.79),2),0)
})
test('manual effects, tokens, legends and sound choices override automatic landing',()=>{
  for(const patch of [{token:true},{legend:true},{kind:'spell'},...['A','off','B','M'].map(visual=>({profile:{summon:{visual}}}))]){
    assert.equal(landingFrame({...unit,...patch},.5),undefined)
    assert.equal(landingSound({...unit,...patch}),undefined)
  }
  for(const sound of ['off','F']){
    const card={...unit,profile:{summon:{sound}}}
    assert.equal(landingSound(card),undefined)
    assert.equal(landingFrame(card,.6).mass,3)
  }
  assert.equal(landingSound(unit),3)
})
test('a tilted disc drops along the table normal, touches flat and settles without sliding',()=>{
  for(const cost of [1,4,7,9]){
    const airborne=frame(cost,.34),hit=frame(cost),settled=frame(cost,.99999)
    assert.ok(airborne.scale>1.3&&airborne.tilt>.25)
    assert.ok(frame(cost,.68).scale<frame(cost,.6).scale)
    assert.equal(hit.scale,1)
    assert.equal(hit.tilt,0)
    assert.equal(hit.spin,0)
    assert.equal(hit.shadow,0)
    assert.ok(frame(cost,.77).scale>1)
    assert.ok(Math.abs(settled.scale-1)<.001&&Math.abs(settled.tilt)<.001)
    assert.ok(airborne.shadow>frame(cost,.67).shadow)
  }
})
