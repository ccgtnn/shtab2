import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/animation/arena.ts'
import {Timeline,retainAim} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {positions,heroes} from '../src/scene/layout.ts'
import {presets} from '../src/animation/presets.ts'
import {rim} from '../src/scene/aim.ts'

function setup(){
  const a=new Arena(7)
  const t=new Timeline(a,{...deathDefaults})
  t.reset(375,620)
  return {a,t}
}
test('lethal contact detaches once, leaves input live and keeps IDs through 7 → 6',()=>{
  const {a,t}=setup()
  const sound=[]
  const step=dt=>t.advance(dt,undefined,d=>sound.push(d.id))
  a.attack(0,7)
  step(229)
  assert.equal(t.deaths.length,0)
  const start=t.points[8]
  assert.equal(step(1).length,1)
  assert.equal(t.deaths.length,1)
  assert.equal(a.canTarget(7),false)
  assert.equal(retainAim({id:7},a.shown),undefined)
  const aim={id:8}
  assert.equal(retainAim(aim,a.shown),aim)
  assert.deepEqual(t.points[8],start)
  step(44)
  assert.deepEqual(sound,[])
  step(1)
  assert.deepEqual(sound,[7])
  assert.notDeepEqual(t.points[8],start)
  assert.ok(a.attack(1,8))
  step(1500)
  assert.deepEqual(sound,[7])
  assert.deepEqual(t.points.slice(8,14),positions(375,620,6,1))
  assert.deepEqual(t.points.slice(14),heroes(375,620))
  assert.equal(t.active,false)
})
test('three simultaneous deaths, pause, slow motion and reset',()=>{
  const {a,t}=setup()
  a.demo('triple',presets.medium)
  assert.ok(a.attack(6,a.enemyHero))
  t.advance(1200*.25)
  assert.equal(t.deaths.length,3)
  const snapshot=JSON.stringify([t.deaths,t.points])
  a.paused=true
  assert.deepEqual(t.advance(500),[])
  assert.equal(JSON.stringify([t.deaths,t.points]),snapshot)
  a.reset()
  t.reset(375,620)
  assert.equal(t.active,false)
  assert.deepEqual(t.deaths,[])
})
test('interrupted reflow is continuous and independent of frame size',()=>{
  function run(dt){
    const {a,t}=setup()
    a.demo('sequence',presets.medium)
    for(let n=0;n<590;n+=dt)t.advance(Math.min(dt,590-n))
    return t
  }
  const a=run(590),b=run(7)
  assert.equal(a.deaths.length,3)
  assert.deepEqual(a.points,b.points)
  assert.deepEqual(a.deaths,b.deaths)
  const p=a.points[13]
  a.advance(.001)
  assert.ok(Math.hypot(a.points[13].x-p.x,a.points[13].y-p.y)<.01)
})
test('a returning attacker follows a new home after simultaneous lethal counter',()=>{
  const {a,t}=setup()
  a.reset(7,[0])
  t.reset(375,620)
  a.attack(1,8,presets.heavy)
  t.advance(310)
  const hit=a.tracks[0]
  const contact=t.sample(hit).m.point
  a.attack(0,7,presets.light)
  t.advance(355)
  assert.deepEqual(t.sample(hit).m.point,contact)
  const home=rim(t.points[1])
  assert.equal(t.sample(hit).m.attacker.x,home.x)
  assert.equal(t.sample(hit).m.attacker.y,home.y)
  assert.deepEqual(t.deaths.map(d=>d.id).sort(),[0,7])
})

test('moving target uses the current rim and remains locked until death',()=>{
  const {a,t}=setup()
  a.demo('seven',presets.medium)
  const aim={id:11}
  const old=rim(t.points[11])
  t.advance(500)
  const now=rim(t.points[11])
  assert.notDeepEqual(now,old)
  assert.equal(t.targetAt(now),11)
  assert.equal(retainAim(aim,a.shown),aim)
  assert.equal(t.targetAt(rim(t.points[10]))===10,false)
  assert.ok(a.attack(0,11))
})
test('zero hold emits death after contact once, cleanup is independent of release',()=>{
  const a=new Arena(2)
  const settings={...deathDefaults,duration:200,reflow:600}
  const t=new Timeline(a,settings)
  t.reset(375,620)
  a.attack(0,2,{...presets.heavy,stop:0})
  const events=[]
  t.advance(301,undefined,()=>events.push('death'),()=>events.push('hit'))
  assert.deepEqual(events,['hit','death'])
  settings.duration=1000
  t.advance(199,undefined,()=>events.push('duplicate'))
  assert.equal(events.length,2)
  assert.equal(t.deaths.length,0)
  assert.ok(a.busy(0))
  assert.ok(t.active)
  t.advance(500)
  assert.equal(t.active,false)
})
test('a long death outlives attack cleanup without blocking the next round',()=>{
  const a=new Arena(1)
  const t=new Timeline(a,{...deathDefaults,duration:1000})
  t.reset(375,620)
  a.demo('single',presets.light)
  t.advance(700)
  assert.equal(a.tracks.length,0)
  assert.equal(t.deaths.length,1)
  a.nextRound()
  assert.ok(a.attack(0,a.enemyHero))
  t.advance(1000)
  assert.equal(t.deaths.length,0)
  assert.equal(a.shown[a.enemyHero],28)
})
test('hero defeat emits no creature death',()=>{
  const {a,t}=setup()
  for(let i=0;i<15;i++){
    assert.ok(a.attack(i%7,a.enemyHero))
    t.advance(750)
    if(a.roundOver)a.nextRound()
  }
  assert.ok(a.finished)
  assert.equal(t.deaths.length,0)
})
