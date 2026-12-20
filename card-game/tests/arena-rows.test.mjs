import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/animation/arena.ts'

const unit={name:'Страж',kind:'creature',attack:2,health:4,cost:1,art:'06',description:''}

test('a simulated board owns its loans, positions and spent attacks',()=>{
  const a=new Arena(0)
  const ids=Array.from({length:7},()=>a.placeRight(1,unit))
  for(const i of [5,1])assert.ok(a.takeControl(ids[i],0,true))
  const copy=new Arena(0)
  copy.copyBoard(a)
  assert.equal(copy.room(1),0)
  assert.equal(copy.placeRight(1,unit),undefined)
  assert.equal(copy.canTakeControl(ids[1],1,1),false)
  assert.ok(copy.takeControl(ids[1],1))
  assert.deepEqual(copy.returnControl(),[ids[5]])
  assert.deepEqual(copy.row(1),ids)
  assert.deepEqual(a.row(0),[ids[5],ids[1]])
  assert.ok(a.spent.has(ids[1]))
  assert.deepEqual(a.returnControl(),[ids[5],ids[1]])
  assert.deepEqual(a.row(1),ids)
})

test('withdrawal releases the reserved place and removes both references',()=>{
  const a=new Arena(0),id=a.placeRight(1,unit)
  a.takeControl(id,0,true)
  assert.ok(a.withdraw(id))
  assert.deepEqual([a.room(0),a.room(1)],[7,7])
  assert.equal(a.spawnAfter(id,unit),undefined)
  assert.deepEqual(a.returnControl(),[])
  assert.equal(a.card(id),undefined)
})

test('visible insertions preserve dead anchors for later summons',()=>{
  const a=new Arena(3)
  a.destroy(1)
  const middle=a.insert(unit,1)
  const token=a.spawnAfter(1,unit)
  assert.deepEqual(a.row(0),[0,token,middle,2])
  a.revive(1)
  assert.deepEqual(a.row(0),[0,1,token,middle,2])
  assert.equal(a.insert(unit,1.5),undefined)
  a.paused=true
  assert.equal(a.spawnAfter(1,unit),undefined)
})

test('reset discards outstanding loans before ids are reused',()=>{
  const a=new Arena(2)
  assert.ok(a.takeControl(3,0,true))
  a.reset(2)
  assert.deepEqual(a.row(1),[2,3])
  assert.deepEqual(a.returnControl(),[])
  assert.deepEqual(a.row(0),[0,1])
})
