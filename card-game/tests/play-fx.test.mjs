import test from 'node:test'
import assert from 'node:assert/strict'
import {readEdits,editedCard,duplicate} from '../src/domain/edits.ts'
import {PlayTrack} from '../src/animation/playFx.ts'
import {PlayHistory} from '../src/arena/playHistory.ts'
import {Secrets} from '../src/arena/secrets.ts'

const step={motion:'nova',tint:'ice',sound:'rise',ms:400}
function read(playFx){
  return readEdits(JSON.stringify({version:2,cards:{fireball:{playFx}}}))
}
test('Play cues survive editing and independent duplication',()=>{
  const edits=read([step])
  assert.deepEqual(editedCard('fireball',edits).profile.playFx,[step])
  const copy=duplicate('fireball',edits)
  copy.playFx[0].ms=600
  assert.equal(edits.fireball.playFx[0].ms,400)
  for(const bad of [[],Array(5).fill(step),[null],[{...step,ms:-1}],[{...step,tint:'constructor'}],[{...step,extra:true}]]){
    assert.throws(()=>read(bad))
  }
})
test('Shared timeline emits cues once including frame boundaries',()=>{
  const track=new PlayTrack([step,{...step,sound:'off'},step])
  const log=[],tick=dt=>track.advance(dt,v=>log.push(v))
  assert.equal(tick(0).progress,0)
  tick(0)
  assert.equal(tick(400).progress,0)
  assert.equal(tick(600).progress,.5)
  assert.equal(tick(200),undefined)
  assert.deepEqual(log,['rise','rise'])
})
test('A hidden play never starts a public animation',()=>{
  const plays=new PlayHistory(),events=[]
  plays.onPublicPlay=e=>events.push(e)
  const g={arena:{ownHero:2},secrets:new Secrets(),decisions:{after(){}}}
  plays.record(g,{kind:'spell',recipe:{effects:[{steps:[{action:'secret'}]}]}})
  plays.record(g,{kind:'weapon'})
  assert.deepEqual(events,[plays.entries[1]])
})
