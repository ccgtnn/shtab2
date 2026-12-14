import {ChainLayer} from '../src/scene/chains.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {presets} from '../src/animation/presets.ts'
import {wounded} from '../src/animation/chains.ts'

function setup(mode,interval=120){
  const a=new Arena(7),t=new Timeline(a,deathDefaults),events=[]
  a.reset(7,wounded(mode))
  t.reset(375,620)
  t.chains.start(mode,interval,presets.medium)
  const step=dt=>t.advance(dt,undefined,undefined,h=>events.push([h.to,a.shown[h.to],h.pulse?.chain]))
  return {a,t,step,events}
}
test('parallel wave has one contact group, partial deaths and no future damage',()=>{
  const {a,t,step}=setup('wave')
  const hp=a.shown.slice()
  step(a.tracks[0].times.contact-1)
  assert.deepEqual(a.shown,hp)
  assert.deepEqual(step(1).map(h=>h.to),[7,8,9,10,11,12,13])
  assert.equal(t.deaths.length,3)
  assert.equal(a.row(1).length,4)
  assert.ok(a.attack(1,a.enemyHero))
  assert.ok(!a.attack(1,9))
  step(3000)
  assert.ok(!t.active)
})
test('timing, tie order and outcomes agree across frames, large dt and speed',()=>{
  for(const mode of ['wave','lightning','explosion','domino','parallel','multi']){
    for(const delay of [0,500]){
      function run(dt){
        const {a,t,step,events}=setup(mode,delay)
        for(let n=0;t.active&&n<5000;n++)step(dt)
        assert.ok(!t.active)
        assert.equal(t.chains.count,0)
        assert.ok(a.shown.every((_,i)=>!a.busy(i)))
        return {events,hp:a.shown}
      }
      const all=run(20000)
      for(const speed of [.25,.5,1,1.5,2])assert.deepEqual(run(16.67*speed),all)
    }
  }
})
test('contact launches the next jump and death start gates the first blast',()=>{
  const b=setup('lightning',0)
  b.step(b.a.tracks[0].times.contact)
  assert.equal(b.a.tracks.at(-1).to,8)
  b.step(5000)
  assert.deepEqual(b.events.map(e=>e[0]),[7,8,9,10,11])
  const c=setup('explosion',75)
  c.step(c.a.tracks[0].times.bounce+74)
  assert.equal(c.a.tracks.length,1)
  c.step(1)
  assert.deepEqual(c.a.tracks.slice(1).map(h=>h.to),[9,11])
  c.step(3000)
  assert.deepEqual(c.a.shown.slice(9,12),[3,0,3])
})
test('domino stores original adjacent IDs before the row closes',()=>{
  const {step,events}=setup('domino')
  step(10000)
  assert.deepEqual(events.map(e=>e[0]),[10,9,11,8,12,7,13])
  assert.ok(events.every(e=>!e[1]))
})
test('parallel chains allow manual input, wait for conflicts and unlock independently',()=>{
  const {a,t,step,events}=setup('parallel',0)
  assert.equal(t.chains.count,2)
  assert.ok(!a.attack(0,7))
  assert.ok(a.attack(0,8))
  assert.ok(a.attack(1,10))
  assert.ok(!a.attack(0,12))
  step(10000)
  assert.deepEqual(events.filter(e=>e[2]===1).map(e=>e[0]),[7,8,9])
  assert.deepEqual(events.filter(e=>e[2]===2).map(e=>e[0]),[13,12,11])
  assert.equal(a.shown[8],1)
  assert.equal(t.chains.count,0)
})
test('multi waits for effect end, five exact HP changes, early death cancels the rest',()=>{
  const run=setup('multi',0)
  const end=run.a.tracks[0].times.end
  run.step(end-1)
  assert.equal(run.a.shown[10],4)
  assert.equal(run.a.tracks.length,1)
  run.step(1)
  assert.equal(run.a.tracks.at(-1).elapsed,0)
  run.step(10000)
  assert.deepEqual(run.events.map(e=>e[1]),[4,3,2,1,0])
  const early=setup('multi',500)
  early.step(end)
  assert.ok(early.a.attack(0,10))
  early.step(10000)
  assert.deepEqual(early.events.map(e=>e[1]),[4,2,1,0])
  assert.ok(!early.t.active)
})
test('pause freezes delayed work and reset cancels pending and active hits',()=>{
  const {a,t,step,events}=setup('lightning',500)
  step(160)
  a.paused=true
  const state=JSON.stringify(a.tracks)
  step(5000)
  assert.equal(JSON.stringify(a.tracks),state)
  a.paused=false
  step(550)
  const before=events.length
  a.reset(7)
  t.reset(375,620)
  step(5000)
  assert.equal(events.length,before)
  assert.ok(!t.active)
  assert.ok(a.attack(0,7))
})

test('manual lethal contact during the gap removes all remaining hits',()=>{
  const {a,t,events,step}=setup('multi',500)
  const end=a.tracks[0].times.end
  step(3*end+1000)
  assert.equal(a.shown[10],2)
  assert.ok(a.attack(0,10))
  step(230)
  assert.equal(a.shown[10],0)
  assert.equal(t.chains.count,0)
  assert.equal(t.deaths.length,1)
  step(5000)
  assert.equal(events.length,4)
  assert.ok(!a.busy(10))
  assert.ok(!a.attack(1,10))
})

test('a second chain may start later and never steals a reserved target',()=>{
  const {a,t,step,events}=setup('multi',0)
  step(40)
  t.chains.start('explosion',0,presets.light)
  assert.equal(t.chains.count,2)
  assert.equal(a.tracks.length,1)
  step(10000)
  assert.deepEqual(events.map(e=>e[1]),[4,2,1,0])
  assert.ok(!t.active)
})

test('chain overlay reuses labels and frees the pool when reset',()=>{
  const {a,t,step}=setup('wave')
  const view=new ChainLayer()
  step(140)
  const draw=()=>{
    view.clear()
    for(const h of a.tracks)view.draw(h,t.sample(h),t.points)
  }
  draw()
  const labels=view.children.slice(1)
  assert.equal(labels.length,7)
  step(30)
  draw()
  assert.ok(labels.every((l,i)=>l===view.children[i+1]))
  t.reset(375,620)
  view.reset()
  assert.ok(labels.every(l=>l.destroyed))
  assert.equal(view.children.length,1)
  assert.ok(!t.active)
  assert.ok(a.shown.every((_,id)=>!a.busy(id)))
  view.destroy({children:true})
})
