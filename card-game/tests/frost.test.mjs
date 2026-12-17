import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/animation/arena.ts'
import {Frost,defaults,fan} from '../src/animation/frost.ts'
import {readIce} from '../src/iceProfile.ts'

for(const variant of ['wave','blizzard','volley'])test('frost '+variant+' snapshots units, pauses, contacts once, no hero or HP changes',()=>{
  const f=new Frost(),a=new Arena(7),s=defaults(variant),hp=a.shown.slice(),calls=[]
  f.cue=(_,key)=>calls.push(key)
  assert.ok(f.start(a,s))
  assert.deepEqual(f.cast.targets,a.row(1))
  assert.equal(f.cast.from,3)
  assert.deepEqual(readIce(JSON.stringify(s)),s)
  f.advance(s.flightMs-1,a)
  a.paused=true
  f.advance(500,a)
  assert.deepEqual(calls,['cast'])
  a.paused=false
  a.shown[7]=0
  f.advance(1,a)
  assert.ok(!f.cast.targets.includes(7))
  f.advance(4000,a)
  assert.deepEqual(calls,['cast','hit'])
  assert.equal(f.cast,undefined)
  hp[7]=0
  assert.deepEqual(a.shown,hp)
})
test('empty rows, restart and invalid settings',()=>{
  const a=new Arena(0),f=new Frost(),s=defaults('volley')
  assert.equal(f.start(a,s),false)
  a.reset(2)
  f.start(a,s)
  f.reset()
  f.advance(500,a)
  assert.equal(f.cast,undefined)
  for(const field of [{volume:-1},{density:999},{variant:'shard'},{flightMs:0},{fresh:'true'}])
    assert.throws(()=>readIce(JSON.stringify({...s,...field})))
})
test('salvo reaches every current slot at the same moment',()=>{
  const a={x:170,y:500}
  for(let n=1;n<=7;n++)for(let i=0;i<n;i++){
    const b={x:20+i*45,y:200}
    assert.deepEqual(fan(a,b,i,n,0),a)
    assert.deepEqual(fan(a,b,i,n,1),b)
  }
})
