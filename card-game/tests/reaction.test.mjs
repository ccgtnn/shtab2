import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Reaction,scenario,cloakLevel} from '../src/animation/reaction.ts'
import {defaults,desktop,restore} from '../src/heroes/settings.ts'

const base=Object.freeze({...defaults,armor:3,amount:7})
test('damage drains shield first and never triggers death',()=>{
  for(const [armor,hp,left] of [[9,30,2],[7,30,0],[3,26,0],[0,23,0]]){
    const {after}=scenario({...base,armor})
    assert.deepEqual(after,{hp,armor:left,attack:0})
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
    const s=Object.freeze({...base,reaction})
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
