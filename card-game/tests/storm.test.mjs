import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Texture} from 'pixi.js'
import mix from '../public/audio/storm/mix.json' with {type:'json'}
import {StormMixer,percent} from '../src/stormMixer.ts'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {presets} from '../src/animation/presets.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {clearance,network,surge} from '../src/animation/tempest.ts'
import {rim} from '../src/scene/aim.ts'
import {ThunderLayer} from '../src/scene/thunder.ts'

function audio(t,fail=false){
  const requests=[],played=[],bus={}
  t.mock.method(globalThis,'fetch',async url=>{
    requests.push(url)
    return {ok:true,arrayBuffer:async()=>url.split('/').pop().split('.')[0]}
  })
  const ctx={
    currentTime:0,state:'running',
    async decodeAudioData(key){
      if(fail&&key==='arc')throw Error('bad mp3')
      return key
    },
    createOscillator(){
      return Object.assign(this.createBufferSource(),{buffer:'body',
        frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}}})
    },
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(node){assert.equal(node,bus)},disconnect(){this.off=true}}},
    createBufferSource(){
      return {
        playbackRate:{},connect(g){return this.level=g},
        start(at){this.at=at;played.push(this)},
        stop(time){this.stopped=true;this.until=time},disconnect(){this.off=true}
      }
    }
  }
  const mixer=new StormMixer(mix)
  const connect=()=>mixer.connect(ctx,bus,'/base/')
  return {mixer,connect,ctx,requests,played}
}

test('Balance, mixer boundaries, live gains, solo, full preview and stop including future sources',async t=>{
  const {mixer,connect,played}=audio(t)
  assert.deepEqual([...mixer.levels.values()],[0,10,12,16,42,77,38])
  assert.deepEqual([-1,0,99.8,250,NaN,Infinity].map(percent),[0,0,100,100,0,0])
  await connect()
  await mixer.preview()
  assert.deepEqual(played.map(s=>s.at),mix.times)
  assert.deepEqual(played.map(s=>s.buffer),mix.keys)
  assert.equal(played[5].level.gain.value,.87*77/100)
  mixer.set('close',150)
  assert.equal(played[5].level.gain.value,.87)
  mixer.profile(2)
  assert.deepEqual([...mixer.levels.values()],mix.profiles[2])
  await mixer.preview('close')
  assert.ok(played.slice(0,7).every(s=>s.stopped&&s.off&&s.level.off))
  assert.equal(played[7].at,0)
  played[7].onended()
  assert.ok(played[7].off)
  mixer.profile(0)
  assert.deepEqual([...mixer.levels.values()],mix.profiles[0])
})

test('decode once, skip only a broken file and never fire stale preview or combat cues',async t=>{
  const {mixer,connect,played,requests}=audio(t,true)
  const loading=connect()
  const preview=mixer.preview()
  mixer.contact('tempest',0)
  mixer.stop()
  await Promise.all([loading,preview,connect()])
  assert.equal(played.length,0)
  assert.deepEqual(requests,mix.keys.map(k=>'/base/audio/storm/'+k+'.mp3'))
  await mixer.preview()
  assert.deepEqual(played.map(s=>s.buffer),mix.keys.filter(k=>k!=='arc'))
})

function board(n=7){
  const a=new Arena(n),t=new Timeline(a,deathDefaults)
  t.reset(320,560)
  return {a,t,cast:(kind='tempest')=>t.magic.start(a,t.points,kind,n,1,presets.medium)}
}
test('one seven-layer mix at the actual contact, independent of speed and busy row',async context=>{
  const {mixer,connect,ctx,played}=audio(context)
  await connect()
  for(const rate of [.25,1,2])for(const busy of [false,true]){
    const {a,t,cast}=board()
    played.length=0
    ctx.currentTime=0
    t.magic.onCue=key=>mixer.cue(key)
    cast()
    const hits=[]
    const step=ms=>{
      ctx.currentTime+=ms/1000/rate
      t.advance(ms,undefined,undefined,h=>{
        if(!h.pulse)return
        hits.push(h.to)
        mixer.contact(h.pulse.storm.spell,h.pulse.index)
      })
    }
    step(260)
    a.paused=true
    t.advance(2000)
    a.paused=false
    step(310)
    if(busy)assert.ok(a.attack(0,9,presets.medium))
    const contact=busy?570+100+130+45+230+60:750
    step(contact-571)
    assert.equal(hits.length,0)
    step(1)
    assert.equal(hits.length,7)
    assert.equal(new Set(hits).size,7)
    assert.deepEqual(played.map(s=>s.buffer),mix.keys)
    const times=[0,0,260/rate,570/rate,contact/rate,contact/rate+15,contact/rate+270]
    played.forEach((s,i)=>assert.ok(Math.abs(s.at*1000-times[i])<1e-6))
    step(2000)
    assert.equal(hits.length,7)
    assert.equal(played.length,7)
    mixer.stop()
    assert.ok(played.every(s=>s.stopped))
  }
})

test('large dt crosses cues once, triple judgment cracks share one damaging event',()=>{
  for(const [kind,expected] of [['tempest',['begin','charge','arc']],['judgment',['crack','crack']],['bolt',['shortCharge']],['spark',[]]]){
    const {t,cast}=board()
    const cues=[]
    t.magic.onCue=c=>cues.push(c)
    cast(kind)
    assert.equal(t.advance(4000).length,kind==='tempest'?7:1)
    assert.deepEqual(cues,expected)
    assert.ok(!t.active)
  }
})

test('empty row cancels, reflow and resize keep the cloud pool reusable and clear on reset',()=>{
  const {a,t,cast}=board(1)
  const art=Object.fromEntries(['orb','flash','ring','streak'].map(k=>[k,Texture.WHITE]))
  const layer=new ThunderLayer(art,[Texture.EMPTY,Texture.EMPTY])
  const draw=()=>layer.draw(t,a,[],320,560)
  cast()
  t.advance(120)
  draw()
  assert.ok(layer.sky.visible)
  assert.ok(a.attack(0,1))
  t.advance(300)
  draw()
  assert.ok(!layer.sky.visible)
  assert.equal(cast(),false)
  let count
  for(let i=0;i<3;i++){
    a.reset(7)
    t.reset(320,560)
    cast()
    t.advance(480)
    draw()
    t.advance(270)
    draw()
    t.resize(950,440)
    t.advance(140)
    layer.draw(t,a,[],950,440)
    count??=layer.sky.children.length
    assert.ok(count<=42)
    assert.equal(layer.sky.children.length,count)
    a.reset()
    t.reset(320,560)
    draw()
    assert.ok(!layer.sky.visible)
    assert.ok(layer.sky.children.every(s=>!s.visible))
  }
  layer.destroy()
  assert.ok(layer.sky.destroyed)
})

test('hero clearance includes streak width for cloud arcs and 1–7 targets',()=>{
  for(const [w,h] of [[320,540],[390,770],[1100,450],[320,270]])for(let n=1;n<=7;n++){
    const {t,a}=board(n)
    t.resize(w,h)
    const hero=rim(t.points[a.enemyHero])
    const targets=a.row(1).map(id=>rim(t.points[id]))
    for(const row of [[],targets]){
      const parts=network(hero,row,52)
      assert.ok(parts.length>=row.length+2)
      for(const {a,b,span} of parts){
        assert.ok(span>0&&clearance(a,b,hero)-span/2>=hero.r*.16-1e-6)
      }
    }
  }
  assert.ok(surge(0)>surge(140)&&surge(140)>surge(90))
})

test('spell accents keep natural tails, vary jumps and cancel previously scheduled thunder',async t=>{
  const {mixer,played,connect}=audio(t)
  await connect()
  mixer.cue('shortCharge')
  mixer.contact('bolt',0)
  assert.deepEqual(played.map(v=>v.buffer),['charge','crack','arc','crack','arc'])
  assert.ok(played[0].playbackRate.value>1)
  played.length=0
  for(let i=0;i<5;i++)mixer.contact(undefined,i)
  assert.deepEqual(played.map(v=>v.buffer),Array(5).fill(['arc','crack']).flat())
  assert.equal(new Set(played.filter(v=>v.buffer==='crack').map(v=>v.playbackRate.value)).size,5)
  played.length=0
  mixer.contact('spark',0)
  mixer.contact('judgment',0)
  mixer.cue('crack')
  mixer.cue('crack')
  assert.deepEqual(played.map(v=>v.buffer),['crack','crack','close','roll','crack','crack'])
  mixer.cue('begin')
  assert.ok(played.slice(0,6).every(v=>v.stopped))
  assert.ok(played.slice(-2).every(v=>!v.stopped))
})

test('three bolt contacts use crack and arc with no thunder, body stops at 90 ms',async t=>{
  const {mixer,connect,played}=audio(t)
  await connect()
  for(const variant of ['dry','body','double']){
    mixer.boltVoice=variant
    mixer.contact('bolt',0)
    const extra=variant==='body'?['body']:variant==='double'?['crack','arc']:[]
    assert.deepEqual(played.map(v=>v.buffer),['crack','arc',...extra])
    if(variant==='body')assert.equal(played[2].until,.09)
    if(variant==='double')assert.deepEqual(played.map(v=>v.at),[0,0,.068,.068])
    mixer.stop()
    played.length=0
  }
})

test('cold launch waits for all available layers, wind is opt-in and pending casts cancel',async t=>{
  const {mixer,connect,played}=audio(t)
  for(let i=0;i<3;i++){
    mixer.profile(i)
    assert.equal(mixer.levels.get('wind'),0)
  }
  mixer.set('wind',21)
  const loading=connect()
  const stale=mixer.beforeCast(()=>assert.fail('reset must cancel a launch'))
  mixer.stop()
  const start=mixer.beforeCast(()=>mixer.cue('begin'))
  assert.equal(played.length,0)
  await Promise.all([loading,stale,start])
  assert.deepEqual(played.map(v=>v.buffer),['wind','distant'])
  assert.equal(played[0].level.gain.value,.87*21/100)
  assert.equal(played[1].at,played[0].at)
})

test('action channels keep independent profiles, bolt voices and scheduled storm layers',async t=>{
  const {mixer,connect,played}=audio(t)
  await connect()
  const first={second:false,profile:'near',volume:50,boltVoice:'dry'}
  const second={second:true,levels:[0,5,10,12,20,24,32],volume:100,boltVoice:'double'}
  mixer.contact('bolt',0,first)
  mixer.contact('bolt',0,second)
  assert.equal(played.length,6)
  assert.equal(played[0].level.gain.value,.87*57/200)
  assert.equal(played[2].level.gain.value,.87*20/100)
  assert.ok(played.every(v=>!v.stopped))
  assert.equal(mixer.boltVoice,'double')
  assert.equal(mixer.levels.get('crack'),42)
  mixer.actionCharge('tempest',1500,first)
  assert.deepEqual(played.slice(6).map(v=>Math.round(v.at*1000)/1000),[0,0,.52,1.14])
  mixer.contact('bolt',0,{...first,volume:0})
  assert.equal(played.length,10)
  mixer.stopActions()
  assert.ok(played.every(v=>v.stopped))
})
