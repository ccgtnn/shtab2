import test from 'node:test'
import assert from 'node:assert/strict'
import {MatchTrack,resting} from '../src/animation/heroMatch.ts'
import {defaults,desktop,restore} from '../src/heroes/settings.ts'
import {scenario} from '../src/animation/reaction.ts'

test('both entrants share one cue and settle together',()=>{
  const track=new MatchTrack()
  track.start('start',1,defaults)
  const half=track.sample(1.6,false)
  assert.deepEqual(half.ally,{effect:'entrance',t:.5})
  assert.deepEqual(half.enemy,half.ally)
  assert.equal(half.cues.length,1)
  assert.deepEqual(track.sample(1.96,false).cues,[{effect:'entrance',ms:960,accent:true}])
  assert.deepEqual(track.sample(2.2,false),resting)
})
test('winner waits until the loser is gone, then remains visible',()=>{
  for(const action of ['win','loss']){
    const track=new MatchTrack()
    const winner=action==='win'?'ally':'enemy',loser=action==='win'?'enemy':'ally'
    track.start(action,0,defaults)
    assert.equal(track.sample(.1,false)[winner].effect,'idle')
    assert.equal(track.sample(1.599,false)[loser].effect,'death')
    const next=track.sample(1.6,false)
    assert.equal(next[loser].effect,'gone')
    assert.equal(next[winner].effect,'victory')
    assert.deepEqual(next.cues.map(e=>e.effect),['victory'])
    assert.equal(track.sample(2.4,false).cues[0].accent,true)
    const final=track.sample(20,false)
    assert.equal(final[winner].effect,'idle')
    assert.equal(final[loser].effect,'gone')
    assert.equal(final.running,false)
    assert.deepEqual(final.cues,[])
  }
})
test('draw removes both without triumph, cancel restores, replay starts fresh',()=>{
  const track=new MatchTrack()
  for(let i=0;i<3;i++){
    track.start('draw',i*3,desktop)
    const first=track.sample(i*3,true)
    assert.deepEqual(first.ally,first.enemy)
    assert.deepEqual(first.cues.map(e=>e.effect),['death'])
    assert.deepEqual(track.sample(i*3+2.1,false).cues,[{effect:'death',ms:2070,accent:true}])
    const end=track.sample(i*3+2.5,false)
    assert.equal(end.ally.effect,'gone')
    assert.equal(end.enemy.effect,'gone')
    assert.deepEqual(end.cues,[])
    track.cancel()
    assert.deepEqual(track.sample(100,true),resting)
  }
})
test('single death, large jumps and speed changes keep one frame per cycle and preserve stats',()=>{
  const s=Object.freeze({...defaults,hp:2,armor:0,matchSpeed:200,reaction:'damage'})
  const track=new MatchTrack()
  track.start('death',0,s)
  assert.equal(track.sample(.8,false).ally.effect,'gone')
  assert.equal(track.sample(10,false).enemy.effect,'idle')
  track.start('win',0,s)
  const now=(4100*100+2000)/2000
  assert.deepEqual(track.sample(now,true).cues.map(e=>[e.effect,!!e.accent]),[['death',false],['death',true],['victory',false]])
  assert.deepEqual(track.sample(now,true).cues,[])
  assert.equal(track.sample(now+.8,false).running,false)
  assert.equal(s.hp,2)
  assert.equal(scenario(s).after.hp,1)
})
test('desktop changes only apply as defaults; match settings persist and validate',()=>{
  assert.deepEqual([desktop.entranceVoice,desktop.deathVoice,desktop.victoryVoice,desktop.matchVolume],['A','C','A',85])
  assert.equal(defaults.deathVoice,'A')
  assert.deepEqual([desktop.reaction,desktop.cloak,desktop.cloakStyle],['buff',false,'C'])
  assert.deepEqual([defaults.reaction,defaults.cloak,defaults.cloakStyle],['damage',false,'A'])
  const saved={...defaults,entrance:'B',death:'C',victory:'B',matchLoop:true,deathMs:2300}
  assert.deepEqual(restore(JSON.parse(JSON.stringify(saved)),desktop),saved)
  assert.equal(restore({matchParticles:9999}).matchParticles,defaults.matchParticles)
  assert.equal(restore({death:'D'}).death,'A')
})

test('changing speed mid-effect keeps the playhead continuous without duplicate cues',()=>{
  const track=new MatchTrack()
  track.start('entrance',0,defaults)
  assert.equal(track.sample(.3,false,100).ally.t,.25)
  assert.equal(track.sample(.3,false,200).ally.t,.25)
  const next=track.sample(.45,false,200)
  assert.equal(next.ally.t,.5)
  assert.deepEqual(next.cues,[])
  assert.equal(track.sample(.63,false,200).cues[0].accent,true)
  assert.deepEqual(track.sample(.75,false,200),resting)
})
test('deterministic fractures and ash disappear completely; particles remain bounded',async()=>{
  const {trajectory,drift,flakes,sectors,dust}=await import('../src/scene/matchGeometry.ts')
  assert.equal(dust.length,160)
  for(const pull of [true,false])for(let i=0;i<sectors.length;i++){
    const mid=trajectory(i,.55,pull)
    assert.equal(trajectory(i,1,pull).alpha,0)
    assert.deepEqual(trajectory(i,.55,pull),mid)
    assert.ok(Object.values(mid).every(Number.isFinite))
  }
  for(const f of flakes){
    assert.equal(drift(f,0).scale,1)
    assert.equal(drift(f,1).scale,0)
  }
})

test('crest descends to the upper rim without changing proportions or clipping the top',async()=>{
  const {crownLayout,crestHeadroom}=await import('../src/scene/matchGeometry.ts')
  let last=-Infinity
  for(let n=0;n<=1000;n++){
    const {top,width,height,show}=crownLayout(n/1000,427/640)
    assert.ok(top>=-crestHeadroom && width<=448)
    assert.ok(Math.abs(height/width-427/640)<1e-9)
    assert.ok(show>=0 && show<=1)
    if(n===0||n===1000)assert.equal(show,0)
    const tip=top+height*.75
    assert.ok(tip>=last-1e-8)
    last=tip
  }
  assert.ok(last>=-144 && last<=-136)
})
