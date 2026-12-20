import test from 'node:test'
import assert from 'node:assert/strict'
import {initialProfile,parseProfile} from '../src/profile/model.ts'
import {localProfiles} from '../src/profile/local.ts'
import {receive,summary,includesCard} from '../src/profile/inventory.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {releaseDecks} from '../src/release/duelDecks.ts'

const pool=discoveryCatalog({})
const a='VB-B2000001',b='VB-B2000003'
test('inventory · previous saves retain cards without marking them new',()=>{
  const old=initialProfile()
  delete old.unseen
  old.cards[a]=2
  const p=parseProfile(JSON.stringify(old))
  assert.deepEqual(p.unseen,[])
  assert.equal(p.cards[a],2)
  for(const unseen of [[b],[a,a],null,'all'])assert.throws(()=>parseProfile(JSON.stringify({...p,unseen})))
})
test('inventory · duplicates, filtered lists and faction progress use stable release identities',()=>{
  const deck=releaseDecks(pool)[0]
  const p=receive(initialProfile(),deck.cards.map(c=>c.cardId))
  assert.equal(p.unseen.length,19)
  assert.equal(Object.values(p.cards).reduce((x,y)=>x+y),30)
  assert.deepEqual(summary(p,pool,''),{owned:19,total:94})
  assert.deepEqual(summary(p,pool,'legions'),{owned:12,total:20})
  assert.equal(pool.filter(c=>includesCard(p,c.cardId,'missing')).length,75)
  assert.ok(includesCard(p,a,'owned')&&includesCard(p,a,'new'))
  assert.ok(!includesCard(p,'other','missing'))
  assert.throws(()=>receive(p,[a,'VB-B2000095']))
  assert.equal(p.cards[a],2)
})
test('inventory · acknowledging one card keeps concurrent PvE progress and other badges',async()=>{
  const map=new Map()
  const store=localProfiles(()=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}))
  const {data}=await store.save(receive(initialProfile(),[a,a,b]),0)
  await store.record('wins')
  const next=await store.seen(a)
  assert.equal(next.data.stats.wins,1)
  assert.deepEqual(next.data.unseen,[b])
  assert.equal((await store.seen(a)).revision,next.revision)
  assert.equal(receive(next.data,[a]).cards[a],3)
  assert.deepEqual(receive(next.data,[a]).unseen,[b])
  assert.deepEqual(data.unseen,[a,b])
})
