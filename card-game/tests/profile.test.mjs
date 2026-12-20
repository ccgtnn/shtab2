import test from 'node:test'
import assert from 'node:assert/strict'
import {initialProfile,parseProfile,trackResults} from '../src/profile/model.ts'
import {localProfiles} from '../src/profile/local.ts'

function storage(){
  const data=new Map()
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}
}
test('profile · portable progress includes inventory, never deck or account data',()=>{
  const p=initialProfile()
  p.cards['VB-B2000001']=2
  p.currencies.gold=12
  p.packs.release1=3
  p.name='Аврора'
  assert.deepEqual(parseProfile(JSON.stringify(p)),p)
  for(const patch of [{schema:2},{avatar:'../x'},{cards:{x:1}},{packs:{x:-1}},{name:' '},
    {level:0},{xp:2.5},{user_id:'foreign'},{stats:{wins:0}}]){
    assert.throws(()=>parseProfile(JSON.stringify({...p,...patch})))
  }
})
test('profile · stale import cannot erase a newer match or overwrite another tab',async()=>{
  const s=storage(),a=localProfiles(()=>s),b=localProfiles(()=>s)
  const first=await a.read()
  await b.record('wins')
  await assert.rejects(a.save(first.data,first.revision))
  const next=await a.read()
  assert.equal(next.data.stats.wins,1)
  const saved=await a.save({...next.data,name:'Ирга'},next.revision)
  assert.equal(saved.data.name,'Ирга')
  assert.deepEqual(await b.read(),saved)
})
test('profile · broken storage stays intact',async()=>{
  const store=localProfiles(()=>({getItem:()=>'{',setItem:()=>assert.fail()}))
  await assert.rejects(store.read())
  await assert.rejects(store.record('draws'))
})
test('profile · one result per completed PvE duel across repeated renders',async()=>{
  const s=storage(),store=localProfiles(()=>s),track=trackResults(store)
  const duel={}
  await track(duel,undefined)
  await Promise.all([track(duel,0),track(duel,0),track({},1),track({},null)])
  assert.deepEqual((await store.read()).data.stats,{wins:1,losses:1,draws:1})
})
