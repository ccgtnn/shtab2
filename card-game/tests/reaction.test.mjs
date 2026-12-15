import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Reaction,scenario,cloakLevel} from '../src/animation/reaction.ts'
import {defaults,desktop,restore} from '../src/heroes/settings.ts'

const base=Object.freeze({...defaults,armor:3,amount:7})
test('damage drains shield first and never triggers death',()=>{
  for(const [armor,hp,left] of [[9,30,2],[7,30,0],[3,26,0],[0,23,0]]){
    const {after}=scenario({...base,armor})
    assert.deepEqual(after,{hp,maxHP:30,armor:left,attack:0})
  }
  assert.equal(scenario({...base,hp:2}).after.hp,1)
})
test('shield presets work without saved armor, including minimum hit',()=>{
  for(const reaction of ['absorb','break','pierce']){
    const {before,after}=scenario({...defaults,amount:1,reaction})
    assert.ok(before.armor>0)
    assert.equal(after.armor>0,reaction==='absorb')
    assert.equal(after.hp<before.hp,reaction==='pierce')
  }
})
test('gains apply on contact once across large steps, repeat and cancel preserve profile',()=>{
  for(const [reaction,key] of [['heal','hp'],['guard','armor'],['buff','attack']]){
    const s=Object.freeze({...base,maxHP:40,reaction})
    const track=new Reaction()
    track.start(s,2)
    assert.equal(track.sample(2,false).stats[key],s[key])
    const hit=track.sample(2.3,false)
    assert.ok(hit.contact)
    assert.equal(hit.stats[key],s[key]+7)
    assert.equal(track.sample(2.4,false).contact,false)
    assert.equal(track.sample(4,false).running,false)
    track.start(s,5)
    assert.equal(track.sample(9,false).contact,true)
    assert.equal(track.sample(9,false).stats[key],s[key]+7)
    track.cancel()
    assert.equal(track.sample(10,true),undefined)
  }
})
test('loop restarts from baseline and emits one contact per sampled cycle',()=>{
  const t=new Reaction()
  t.start(base,0)
  assert.equal(t.sample(.3,true).stats.hp,26)
  assert.equal(t.sample(1.6,true).stats.hp,30)
  assert.equal(t.sample(16.4,true).contact,true)
  assert.equal(t.sample(16.4,true).contact,false)
  assert.equal(t.sample(16.4,true).stats.hp,26)
})
test('cloak reverses continuously and old profiles inherit safe defaults',()=>{
  const half=cloakLevel(0,1,.25)
  assert.equal(half,.5)
  assert.equal(cloakLevel(half,0,0),half)
  assert.equal(cloakLevel(half,0,1),0)
  assert.equal(restore({hp:9},desktop).criticalAt,10)
  assert.equal(restore({reaction:'unknown',cloakSpeed:0}).reaction,'damage')
  const s={...desktop,cloak:true,cloakStyle:'C',reaction:'pierce',hitStyle:'B',critical:false}
  assert.deepEqual(restore(JSON.parse(JSON.stringify(s)),desktop),s)
})
test('heavy contact follows shared speed and finished effects never restart on ambient ticks',()=>{
  const t=new Reaction()
  t.start({...base,hitStyle:'C',reactionSpeed:200},1)
  assert.equal(t.sample(1.149,false).stats.hp,30)
  assert.equal(t.sample(1.15,false).contact,true)
  assert.equal(t.sample(1.15,false).stats.hp,26)
  assert.equal(t.sample(1.8,false).running,false)
  assert.equal(t.sample(4.2,false).contact,false)
  assert.equal(t.sample(4.2,false).stats.hp,26)
  t.start(base,5)
  t.cancel()
  assert.equal(t.sample(6,false),undefined)
})

test('healing caps at maxHP and reports only restored health, independent of baseHP',()=>{
  for(const baseHP of [20,30,45]){
    const s={...base,hp:32,baseHP,maxHP:35,reaction:'heal'}
    const healed=scenario(s)
    assert.equal(healed.after.hp,35)
    assert.equal(healed.amount,3)
    const full=scenario({...s,hp:35})
    assert.equal(full.amount,0)
    assert.equal(full.after.hp,35)
  }
})
test('old profiles keep current health even above the preset maximum',()=>{
  for(const preset of [defaults,desktop]){
    const old=restore({hp:72,baseHP:25},preset)
    assert.deepEqual([old.hp,old.baseHP,old.maxHP],[72,25,72])
    const saved={...old,maxHP:85,reaction:'boost'}
    assert.deepEqual(restore(JSON.parse(JSON.stringify(saved)),preset),saved)
    assert.equal(restore({hp:12,baseHP:65,maxHP:18},preset).maxHP,18)
  }
})
test('health boost increases both values once, keeps the gap and resets on loop and cancel',()=>{
  const s=Object.freeze({...base,hp:28,baseHP:31,maxHP:35,reaction:'boost'})
  const track=new Reaction()
  track.start(s,0)
  for(const now of [0,.3,1.6,1.9]){
    const frame=track.sample(now,true)
    const gain=frame.age>=0?7:0
    assert.equal(frame.stats.hp,s.hp+gain)
    assert.equal(frame.stats.maxHP,s.maxHP+gain)
    assert.equal({...s,...frame.stats}.baseHP,31)
  }
  track.start(s,2)
  assert.equal(track.sample(3,false).stats.maxHP,42)
  track.cancel()
  assert.equal(track.sample(4,false),undefined)
  assert.deepEqual([s.hp,s.maxHP,s.baseHP],[28,35,31])
})
test('one sound per contact, selected by actual armor outcome or gain',()=>{
  for(const [reaction,armor,sound] of [
    ['damage',0,'hit'],['damage',9,'absorb'],['damage',7,'break'],['damage',2,'pierce'],
    ['guard',0,'guard'],['guard',3,'guard'],['heal',3,undefined],['boost',3,undefined],['buff',3,undefined],
    ['absorb',0,'absorb'],['break',0,'break'],['pierce',0,'pierce'],
  ]){
    const track=new Reaction()
    track.start({...base,reaction,armor},0)
    assert.deepEqual([0,.3,.3,.6,2].map(now=>track.sample(now,false).sound),
      [undefined,sound,undefined,undefined,undefined])
  }
})
