import test from 'node:test'
import assert from 'node:assert/strict'
import {Change,phase,particleLimit} from '../src/animation/heroChange.ts'
import {defaults,desktop,restore,changeFields} from '../src/heroes/settings.ts'

test('Both directions cross once at midpoint and finish cleanly on a large step',()=>{
  for(const [a,b] of [['serafina','irga'],['irga','serafina']]){
    const change=new Change()
    assert.ok(change.start(a,b,'B',0))
    assert.equal(change.start(a,b,'A',1),false)
    assert.equal(change.advance(.749,desktop,false).face,a)
    assert.equal(change.advance(.75,desktop,false).face,b)
    assert.equal(change.advance(.75,desktop,false).changed,false)
    assert.equal(change.advance(3,desktop,false).running,false)
    assert.equal(change.advance(4,desktop,false),undefined)
    change.start(a,b,'C',10)
    const end=change.advance(100,desktop,false)
    assert.equal(end.face,b)
    assert.equal(end.changed,true)
    assert.equal(end.t,1)
  }
})
test('Replay remembers direction and style, cancellation and reset discard pending work',()=>{
  const change=new Change()
  assert.equal(change.replay('a',0),false)
  change.start('a','b','D',0)
  change.advance(2,desktop,false)
  assert.ok(change.replay('b',2))
  assert.equal(change.advance(2,desktop,false).face,'b')
  const replay=change.advance(2.3,desktop,false)
  assert.equal(replay.face,'a')
  assert.equal(replay.kind,'D')
  change.cancel()
  assert.equal(change.advance(9,desktop,false),undefined)
  assert.ok(change.replay('a',10))
  assert.equal(change.advance(11,desktop,false).face,'b')
  change.reset()
  assert.equal(change.replay('b',12),false)
  assert.equal(change.advance(13,desktop,true),undefined)
})
test('Loop alternates with a quiet gap and honors playback speed',()=>{
  const change=new Change()
  change.start('a','b','A',0)
  const fast={...desktop,changeSpeed:200}
  assert.equal(change.advance(.4,fast,true).face,'b')
  assert.equal(change.advance(.8,fast,true).t,1)
  assert.equal(change.advance(1.45,fast,true).face,'a')
  assert.equal(change.advance(2.5,fast,true).face,'b')
  assert.equal(change.advance(3,fast,false).running,false)
})
test('Endpoints are still, midpoint masks the portrait, settings and budget are bounded',()=>{
  for(const t of [0,1]){
    const p=phase(t)
    assert.equal(p.energy,0)
    assert.equal(p.visibility,1)
  }
  assert.equal(phase(.5).visibility,0)
  assert.equal(defaults.changeDuration,1500)
  for(const [key,,lo,hi] of changeFields){
    for(const n of [lo,hi])assert.equal(restore({[key]:n})[key],n)
    for(const n of [lo-1,hi+1])assert.equal(restore({[key]:n})[key],defaults[key])
  }
  assert.equal(restore({particles:particleLimit}).particles,particleLimit)
  assert.equal(restore({changeKind:'D'}).changeKind,'D')
  assert.equal(restore({changeKind:'X'}).changeKind,'A')
})

test('Skipped loops resolve by parity and never emit the same switch twice',()=>{
  const track=new Change()
  track.start('first','second','C',0)
  const sample=track.advance(1.95*101+.25,desktop,true)
  assert.equal(sample.face,'second')
  assert.equal(sample.changed,true)
  assert.equal(track.advance(1.95*101+.25,desktop,true).changed,false)
  assert.equal(track.advance(1.95*102+.25,desktop,true).face,'first')
  track.cancel()
  assert.equal(track.advance(500,desktop,true),undefined)
})

test('Fractional frame steps match a single jump exactly at the switch and finish',()=>{
  for(const fps of [24,40,60,120]){
    const track=new Change()
    track.start('a','b','A',0)
    let switches=0
    for(let i=0;i<=fps*1.5;i++){
      const result=track.advance(i/fps,desktop,false)
      switches+=Number(result.changed)
      assert.equal(result.face,i<fps*.75?'a':'b')
      assert.equal(result.running,i<fps*1.5)
    }
    assert.equal(switches,1)
  }
})
