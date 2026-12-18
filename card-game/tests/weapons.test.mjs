import test from 'node:test'
import assert from 'node:assert/strict'
import {Equipment,heroHit} from '../src/domain/effects/weapons.ts'
import {CreatureStates} from '../src/domain/creatureStates.ts'
import {AttackTurn} from '../src/arena/attacks.ts'

const blade={cardId:'a',attack:2,durability:2}
const axe={cardId:'b',attack:3,durability:2}

test('slots belong to seats, replacing even the same card breaks the old copy once',()=>{
  const gear=new Equipment()
  assert.equal(gear.equip(0,blade),undefined)
  gear.equip(1,axe)
  gear.change(0,-1)
  assert.deepEqual(gear.equip(0,blade),{seat:0,weapon:blade,reason:'replacement'})
  assert.equal(gear.slot(0).remaining,2)
  assert.equal(gear.slot(1).weapon,axe)
  assert.equal(gear.equip(0,axe).weapon,blade)
  assert.equal(blade.durability,2)
})

test('repair caps at printed durability, sabotage breaks once, empty slots stay empty',()=>{
  const gear=new Equipment()
  gear.equip(1,axe)
  gear.change(1,-1)
  gear.change(1,5)
  assert.equal(gear.slot(1).remaining,2)
  assert.deepEqual(gear.change(1,-3),{seat:1,weapon:axe,reason:'effect'})
  assert.equal(gear.change(1,-2),undefined)
  gear.change(1,1)
  assert.equal(gear.slot(1),undefined)
})

test('hero spends an attack independently of weapon replacement, freeze and turn reset',()=>{
  const turn=new AttackTurn(),gear=new Equipment()
  const ready=()=>turn.heroReady(14,{},gear.slot(0)?.weapon.attack??0)
  assert.equal(ready(),false)
  gear.equip(0,blade)
  assert.equal(turn.heroReady(14,{freeze:true},2),false)
  assert.equal(ready(),true)
  turn.record(14)
  gear.equip(0,axe)
  assert.equal(ready(),false)
  turn.reset()
  assert.equal(ready(),true)
})

test('last contact retains the source, hitting a protected hero also consumes durability',()=>{
  const gear=new Equipment()
  gear.equip(0,blade)
  const states=new CreatureStates()
  states.protectedHeroes.add(14)
  const hit=heroHit('hero',1,states.damage(14,2,1))
  assert.deepEqual(hit,{kill:false,excess:0})
  assert.equal(gear.contact(0,hit).broken,undefined)
  const last=gear.contact(0,heroHit('creature',1,states.damage(1,2,1)))
  assert.equal(last.weapon,blade)
  assert.equal(last.kill,true)
  assert.equal(last.excess,1)
  assert.deepEqual(last.broken,{seat:0,weapon:blade,reason:'attack'})
  assert.equal(gear.slot(0),undefined)
  assert.equal(gear.contact(0,hit).weapon,undefined)
})

test('only direct lethal creature damage counts, after protection and armor',()=>{
  const states=new CreatureStates()
  const hit=(hp)=>heroHit('creature',hp,states.damage(1,3,hp))
  assert.deepEqual(heroHit('hero',1,states.damage(2,3,1)),{kill:false,excess:0})
  states.grant(1,{armor:1})
  assert.deepEqual(hit(1),{kill:true,excess:1})
  assert.deepEqual(hit(2),{kill:true,excess:0})
  assert.deepEqual(hit(3),{kill:false,excess:0})
  states.grant(1,{divine:true})
  assert.deepEqual(hit(1),{kill:false,excess:0})
})

test('invalid values cannot destroy or corrupt an equipped weapon',()=>{
  const gear=new Equipment()
  gear.equip(0,blade)
  for(const durability of [0,NaN,1.5])assert.throws(()=>gear.equip(0,{...axe,durability}),RangeError)
  assert.throws(()=>gear.change(0,NaN),RangeError)
  assert.equal(gear.slot(0).weapon,blade)
})
