import test from 'node:test'
import assert from 'node:assert/strict'
import {artLoader} from '../src/arena/artLoader.ts'

const id='vb2-009'
test('retry after both images fail requests a fresh original and keeps successful cards',async()=>{
  const pictures=new Map(),requests=[]
  let offline=true
  const prepare=artLoader({pictures,thumbnail(key){
    if(!pictures.has(key)){
      requests.push(key)
      const broken=offline&&key===id
      pictures.set(key,{decode:async()=>{if(broken)throw Error('original')}})
    }
    return pictures.get(key)
  }},async()=>{throw Error('backup')})
  await assert.rejects(prepare([id,'other']),/backup/)
  offline=false
  await prepare([id,'other'])
  assert.deepEqual(requests,[id,'other',id])
})

test('overlapping batches share pending work and report their own progress',async()=>{
  const pictures=new Map(),gate=Promise.withResolvers(),progress=[]
  let calls=0
  const prepare=artLoader({pictures,thumbnail:()=>({decode(){calls++;return gate.promise}})},async()=>assert.fail())
  const first=prepare([id],(n,total)=>progress.push([n,total]))
  const retry=prepare([id],(n,total)=>progress.push([n,total]))
  gate.resolve()
  await Promise.all([first,retry])
  assert.equal(calls,1)
  assert.deepEqual(progress,[[1,1],[1,1]])
})

test('successful backup stays cached across games',async()=>{
  const pictures=new Map(),backup={}
  let calls=0
  const prepare=artLoader({pictures,thumbnail:()=>({decode:async()=>{throw Error()}})},async path=>{
    calls++
    assert.equal(path,'tokens/'+id+'.webp')
    return backup
  })
  await prepare([id])
  await prepare([id])
  assert.equal(pictures.get(id),backup)
  assert.equal(calls,1)
})
