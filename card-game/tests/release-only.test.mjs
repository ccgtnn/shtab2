import test from 'node:test'
import assert from 'node:assert/strict'
import {arenaDeck,trialSupport,trialCard} from '../src/arena/catalog.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {library,localEdits,inGroup,originals} from '../src/release/library.ts'
import {custom} from '../src/domain/catalog.ts'
import {owners} from '../src/domain/edits.ts'

const saved={eyra:{name:'Старая карта',art:'06'},'VB-00000001':{template:'wanderer',name:'Моя карта'}}
test('legacy edits cannot enter groups, claim art, leak into exports or open by URL',()=>{
 const edits=library(saved),pool=discoveryCatalog(saved)
 assert.equal(pool.length,95)
 assert.ok(!owners(edits).has('06'))
 assert.deepEqual(Object.keys(localEdits(edits)),['VB-00000001'])
 for(const group of ['all','changed','archive','creature','weapon','spell','custom','release']){
  assert.equal(inGroup('eyra',group,edits),false)
 }
 for(const id of ['eyra','riftCub','spark','VB-00000002'])assert.equal(trialCard(pool,id),undefined)
 assert.equal(trialCard(pool,'VB-00000001').name,'Моя карта')
 assert.ok(saved.eyra)
})
test('arena opening, reserve and every trial use release cards and local creations only',()=>{
 const pool=discoveryCatalog(saved)
 const deck=arenaDeck(pool)
 assert.equal(new Set(deck.map(c=>c.cardId)).size,94)
 assert.ok(deck.every(c=>originals[c.cardId]))
 assert.ok(deck.slice(0,10).some(c=>c.kind==='weapon'))
 for(const selected of pool){
  const trial=arenaDeck(pool,selected)
  const support=trialSupport(trial,selected,pool)
  assert.ok(trial.includes(selected))
  assert.ok([...support.hand,...trial].every(c=>custom(c.cardId)),selected.name)
  assert.ok(support.hand.every(c=>c.cardId!==selected.cardId),selected.name)
 }
})
test('release cards support freeze, healing, weapons and fire listeners',()=>{
 const pool=discoveryCatalog({})
 function helper(id){
  const c=trialCard(pool,'VB-B2000'+id)
  return trialSupport(arenaDeck(pool,c),c,pool).hand[0]
 }
 assert.equal(helper('001').kind,'weapon')
 assert.equal(helper('023').school,'ice')
 assert.equal(helper('030').school,'fire')
 for(const id of ['050','052'])assert.ok(helper(id).recipe.effects.some(e=>e.steps.some(s=>s.action==='heal'||s.steps?.some(t=>t.op==='heal'))))
})
