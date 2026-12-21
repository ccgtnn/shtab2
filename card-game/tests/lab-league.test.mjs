import test from 'node:test'
import assert from 'node:assert/strict'
import {league,standings,rounds} from '../src/lab/league.ts'
import {profiles} from '../src/lab/schedule.ts'

test('fifteen complete rounds pair every archetype twice with a single unique deal',()=>{
  const pairs=new Set(),codes=new Set()
  const schedule=rounds(101)
  assert.equal(schedule.length,15)
  for(const round of schedule){
    assert.equal(new Set(round.flatMap(m=>[m.a,m.b])).size,16)
    for(const {a,b,seed} of round){
      assert.notEqual(a,b)
      pairs.add([a,b].sort().join(':'))
      assert.ok(seed>100100000&&seed<1e9)
      codes.add(seed)
    }
  }
  assert.equal(pairs.size,120)
  assert.equal(codes.size,120)
  assert.deepEqual(schedule,rounds(101))
})

test('champions stay on their own decks, absent models use tactics, results count both seats',async()=>{
  const models=profiles.map((p,i)=>i%2?{id:String(i),model:{path:p.id}}:undefined)
  const updates=[]
  const result=await league(101,12,models,async(pair,left,right,n)=>{
    assert.equal(left,models[pair.first])
    assert.equal(right,models[pair.second])
    assert.equal(pair.seat,n%2)
    return n<2?-1:0
  },r=>updates.push(r.matches.length))
  assert.deepEqual(updates,Array.from({length:15},(_,i)=>8*(i+1)))
  assert.equal(result.matches.length,120)
  const rows=standings(JSON.parse(JSON.stringify(result)))
  assert.equal(rows.length,16)
  assert.equal(rows.reduce((s,r)=>s+r.points,0),240)
  assert.equal(rows.filter(r=>r.d===2).length,2)
  for(const r of rows){
    assert.equal(r.w+r.d+r.l,30)
    assert.equal(r.points,15)
    assert.equal(r.first+r.second,r.points)
    assert.equal(r.rank,1)
  }
})

test('wins follow the profile after the seat swap and ties share rank',async()=>{
  const result=await league(42,96,[],async({first,second})=>first<second?0:1,()=>{})
  const rows=standings(result)
  assert.equal(rows[0].path,profiles[0].id)
  assert.equal(rows[0].points,30)
  assert.equal(rows.at(-1).l,30)
  assert.equal(rows[1].rank,2)
})

test('first seat is counted for each player independently of pairing order',async()=>{
  const result=await league(101,12,[],async()=>0,()=>{})
  assert.ok(standings(result).every(row=>row.first===15&&row.second===0))
})
