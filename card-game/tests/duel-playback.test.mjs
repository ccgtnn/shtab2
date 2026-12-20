import test from 'node:test'
import assert from 'node:assert/strict'
import {duelPlayback} from '../src/arena/duelPlayback.ts'
import {desktop} from '../src/heroes/settings.ts'

function setup(){
  const match={duel:{},arena:{}},events=[]
  let paused=true
  const playback=duelPlayback(match,desktop,{
    stop(){events.push('stop')},
    cue(c){events.push(c.accent?'accent':c.effect)}
  },()=>paused)
  return {...playback,match,events,pause(value){paused=value}}
}
test('handoff and paused resizes do not consume the first entrance cue',()=>{
  const p=setup()
  p.frame(0);p.frame(0)
  assert.deepEqual(p.events,[])
  p.pause(false)
  p.frame(0);p.frame(0)
  p.pause(true);p.frame(0);p.pause(false);p.frame(.1)
  assert.deepEqual(p.events,['entrance'])
})
test('exit cancels the old sound before the next duel and handoff',()=>{
  const p=setup()
  p.pause(false);p.frame(0)
  p.pause(true);p.stop()
  assert.deepEqual(p.events,['entrance','stop'])
  p.match.duel={}
  p.frame(.15)
  assert.equal(p.events.length,2)
  p.pause(false);p.frame(.15)
  assert.deepEqual(p.events,['entrance','stop','entrance'])
})
