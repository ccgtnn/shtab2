import test from 'node:test'
import assert from 'node:assert/strict'
import {empty} from '../src/ai/archive.ts'
import {champion,recordSelection} from '../src/ai/champions.ts'
import {compare,passes,qualify,drawBlock} from '../src/lab/selection.ts'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {tracks} from '../src/lab/training.ts'

const candidate={id:'1',model:{generation:2,path:'ice'}}
const current={id:'2',model:{generation:10,path:'ice'}}
const other={id:'3',model:{generation:20,path:'flame'}}
const perfect=async(_,bot,count)=>Array(count).fill(bot===candidate?1:bot?0.5:0)

test('one sign per paired deal, no promotion from ties, narrow samples or one matchup',()=>{
  const zero=Array(120).fill(0)
  const diff=zero.map((_,i)=>i<16?1:0)
  const c=compare(diff,zero)
  assert.deepEqual(c,{better:8,worse:0,tied:52,p:1/256,rivals:8,margin:16/120})
  assert.ok(passes(c))
  assert.equal(compare([1,0],[0,1]).p,1)
  assert.equal(compare([1,1,0,1,1,0],[0,0,1,1,0,0]).p,.5)
  assert.ok(!passes({...c,better:7}))
  assert.ok(!passes({...c,rivals:1}))
  assert.ok(!passes({...c,margin:.01}))
  assert.ok(!passes({...c,p:.011}))
  assert.throws(()=>compare([1],[1]))
})

test('fixed balanced control, fresh confirmation and matched deals for all three bots',async()=>{
  const used=new Set(),seed=drawBlock(used)
  assert.ok(seed>=1e9&&seed<4e9&&used.has(seed))
  assert.notEqual(drawBlock(used),seed)
  const calls=[]
  const result=await qualify(candidate,current,seed,async(label,bot,count,start)=>{
    calls.push([bot?.id,count,start])
    const opponents=new Set()
    for(let i=0;i<count;i+=2){
      const pair=scheduled(i,start,2,-1,true)
      opponents.add(pair.second)
      assert.deepEqual(scheduled(i+1,start,2,-1,true),{seat:1,seed:pair.seed,first:pair.second,second:2})
    }
    assert.equal(opponents.size,15)
    return perfect(label,bot,count)
  })
  assert.deepEqual(calls,[30,120].flatMap(n=>['1',undefined,'2'].map(id=>[id,n,n===30?seed:seed+15])))
  assert.ok(result.promoted)
  assert.equal(result.budget,96)
  assert.deepEqual(result.rounds[1].scores,[120,0,60])
})

test('must beat each reference independently and finish the confirmation',async()=>{
  for(const block of [current,undefined]){
    const result=await qualify(candidate,current,1,async(l,e,n)=>e===block?Array(n).fill(1):perfect(l,e,n))
    assert.equal(result.rounds.length,1)
    assert.equal(result.promoted,false)
  }
  const tied=await qualify(candidate,current,1,async(l,e,n)=>n===120&&e===current?Array(n).fill(1):perfect(l,e,n))
  assert.equal(tied.promoted,false)
  await assert.rejects(qualify(candidate,undefined,1,async()=>[]))
  await assert.rejects(qualify(candidate,other,1,perfect))
})

test('old archives default to tactics, champion survives higher imports and failed challengers',async()=>{
  const state=empty()
  state.models.push(candidate,current,other)
  assert.equal(champion(state,'ice'),undefined)
  const first=await qualify(candidate,undefined,1,perfect)
  recordSelection(state,first)
  const failed=await qualify(current,candidate,100,perfect)
  recordSelection(state,failed)
  assert.equal(state.selections.length,2)
  assert.equal(champion(state,'ice'),candidate)
  assert.throws(()=>recordSelection(state,first))
  const saved=structuredClone(state)
  saved.champions.flame='1'
  const batch=tracks(-1,profiles.map(p=>champion(saved,p.id)),true)
  assert.deepEqual(batch[2].parent,candidate)
  assert.equal(batch[3].parent,undefined)
  assert.equal(tracks(2,[],true,current)[0].parent,current)
})
