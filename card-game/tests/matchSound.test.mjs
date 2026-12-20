import test from 'node:test'
import assert from 'node:assert/strict'
import {MatchSound} from '../src/heroes/matchSound.ts'
import {MatchTrack} from '../src/animation/heroMatch.ts'
import {defaults,desktop,restore} from '../src/heroes/settings.ts'

function setup(){
  const starts=[],stops=[],gains=[]
  let decodes=0
  const ctx={
    currentTime:0,
    async decodeAudioData(){decodes++;return {}},
    createGain(){
      const gain={value:1,setTargetAtTime(v){this.value=v}}
      gains.push(gain)
      return {context:ctx,connect(){},disconnect(){},gain}
    },
    createBufferSource(){
      return {connect(n){return n},start(...args){starts.push(args)},stop(t){stops.push(t)}}
    },
  }
  const sound=new MatchSound('data:audio/mpeg;base64,AA==')
  sound.connect({ctx,mix:{}})
  return {sound,starts,stops,gains,decodes:()=>decodes}
}
test('nine separate beds, one decode, no lingering preview or late playback after cancel',async()=>{
  const {sound,starts,stops,decodes,gains}=setup()
  const pending=sound.preview('entrance','B')
  sound.stop()
  await pending
  assert.equal(starts.length,0)
  const clips=new Set()
  for(const event of ['entrance','death','victory'])for(const voice of ['A','B','C']){
    const n=starts.length
    await sound.preview(event,voice)
    clips.add(starts[n][1])
  }
  assert.equal(clips.size,9)
  assert.equal(decodes(),1)
  assert.ok(starts.every(([,x,len])=>x>=0&&len>0&&x+len<=21.441))
  sound.stop()
  assert.equal(starts.length,stops.length)
  sound.setVolume(0)
  await sound.preview('victory','C')
  assert.equal(starts.length,stops.length)
  assert.equal(gains[0].value,0)
})
test('draw plays one destruction and one collapse per cycle; replay never changes pitch',async()=>{
  const {sound,starts}=setup()
  const track=new MatchTrack()
  track.start('draw',0,desktop)
  async function sample(t){
    for(const cue of track.sample(t,true,200).cues)await sound.cue(cue,'B')
  }
  await sample(0)
  await sample(1.034)
  assert.equal(starts.length,1)
  await sample(1.035)
  await sample(1.035)
  assert.equal(starts.length,2)
  await sample(1.475)
  await sample(2.51)
  assert.deepEqual(starts.slice(2),starts.slice(0,2))
})
test('audio choices are independent from effects and validated on restore',()=>{
  const s={...desktop,cloak:true,death:'A',entranceVoice:'C',deathVoice:'B',victoryVoice:'A',matchVolume:27}
  assert.deepEqual(restore(JSON.parse(JSON.stringify(s)),desktop),s)
  assert.equal(restore({deathVoice:'D'}).deathVoice,'A')
  assert.equal(restore({matchVolume:101}).matchVolume,defaults.matchVolume)
  assert.equal(restore({matchVolume:0}).matchVolume,0)
})

test('preparing the entrance respects mute and never plays before its cue',async()=>{
  const {sound,starts,decodes}=setup()
  sound.setVolume(0)
  await sound.prepare()
  assert.equal(decodes(),0)
  sound.setVolume(85)
  await sound.prepare()
  assert.equal(decodes(),1)
  assert.equal(starts.length,0)
  await sound.cue({effect:'entrance',accent:false},'A')
  assert.equal(starts.length,1)
  assert.equal(decodes(),1)
})

test('leaving a suspended battle stops the recording without a tail on resume',async()=>{
  const {sound,stops}=setup()
  await sound.cue({effect:'entrance'},'A')
  sound.stop(true)
  assert.deepEqual(stops,[0])
})
