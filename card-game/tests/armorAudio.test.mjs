import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ArmorAudio} from '../src/armorAudio.ts'
import {defaults,desktop,restore} from '../src/heroes/settings.ts'

function setup(){
  const starts=[],stops=[],gains=[]
  let decoded=0
  const ctx={
    currentTime:1,
    async decodeAudioData(){decoded++;return {}},
    createGain(){
      const gain={value:1,setTargetAtTime(v){this.value=v}}
      gains.push(gain)
      return {context:ctx,connect(){},disconnect(){},gain}
    },
    createBufferSource(){
      return {playbackRate:{},connect(node){return node},
        start(...args){starts.push(args)},stop(time){stops.push(time)}}
    },
  }
  const audio=new ArmorAudio('data:audio/mpeg;base64,AA==')
  return {audio,output:{ctx,mix:{}},starts,stops,gains,decoded:()=>decoded}
}

test('armor clips share a decode, piercing adds one delayed accent to the selected fracture',async()=>{
  const {audio,output,starts,decoded}=setup()
  const offsets=new Set()
  for(const style of ['A','B','C']){
    const s={...defaults,guardVoice:style,breakVoice:style}
    await audio.play(output,'guard',s)
    await audio.play(output,'break',s)
    await audio.play(output,'pierce',s)
    const [guard,fracture,pierce,accent]=starts.splice(0)
    assert.deepEqual(fracture,pierce)
    assert.ok(accent[0]>pierce[0])
    offsets.add(guard[1])
    offsets.add(fracture[1])
    offsets.add(accent[1])
    for(const [,start,length] of [guard,fracture,accent])assert.ok(start>=0&&start+length<=6.76)
  }
  assert.equal(offsets.size,7)
  assert.equal(decoded(),1)
})
test('rapid audition supersedes pending decode and fades all previous layers; zero volume mutes',async()=>{
  const {audio,output,starts,stops,gains,decoded}=setup()
  const s={...defaults,armorVolume:55}
  await Promise.all([audio.play(output,'guard',s),audio.play(output,'pierce',s)])
  assert.equal(decoded(),1)
  assert.equal(starts.length,2)
  assert.equal(gains[0].value,.55)
  await audio.play(output,'guard',{...s,armorVolume:0})
  assert.equal(gains[0].value,0)
  assert.equal(starts.length,2)
  assert.deepEqual(stops,[1.03,1.03])
  const pending=audio.play(output,'guard',s)
  audio.stop()
  await pending
  assert.equal(starts.length,2)
})
test('audio settings round-trip independently and older profiles keep full absorption gain',()=>{
  for(const preset of [defaults,desktop]){
    const saved={...preset,guardVoice:'C',breakVoice:'B',armorVolume:47}
    assert.deepEqual(restore(JSON.parse(JSON.stringify(saved)),preset),saved)
    const bad=restore({guardVoice:'D',breakVoice:null,armorVolume:101},preset)
    assert.equal(bad.guardVoice,'A')
    assert.equal(bad.breakVoice,'A')
    assert.equal(bad.armorVolume,100)
    assert.equal(restore({hp:28},preset).armorVolume,100)
    assert.equal(restore({armorVolume:0},preset).armorVolume,0)
  }
})
