import test from 'node:test'
import assert from 'node:assert/strict'
import {collection} from '../src/domain/collection.ts'
import {searchCards} from '../src/domain/edits.ts'
import {originals} from '../src/release/library.ts'
const find=(filters,edits=originals,group='all',query='')=>collection(edits,query,group,filters)
test('both views share release order and group search',()=>{
 for(const group of ['all','creature','spell','token','custom','changed'])
  assert.deepEqual(find({},originals,group),searchCards(originals,'',group))
 assert.deepEqual(find({archetype:'ice',faction:'college',mana:'8',rarity:'legendary',ability:'cry'},originals,'creature','эйра'),['VB-B2000028'])
 assert.deepEqual(find({archetype:'hounds',faction:'college'}),[])
})
test('zero mana, edited rules and tribes are filtered on live values without old tokens',()=>{
 const edits={'VB-12345678':{template:'blank',cost:0,rarity:'epic',rules:{taunt:true,tribe:'beast',rattle:'random',rattleValue:1}}}
 assert.deepEqual(find({mana:'0',ability:'taunt',tribe:'beast',rarity:'epic'},edits,'changed'),['VB-12345678'])
 assert.deepEqual(find({tribe:'beast'},edits,'token'),[])
 assert.deepEqual(find({ability:'rattle',tribe:'beast'},edits),['VB-12345678'])
 assert.deepEqual(find({ability:'cry'},edits),[])
 assert.deepEqual(find({ability:'taunt'},edits,'spell'),[])
})
test('sort by edited mana or Russian name without touching deck order',()=>{
 const a='VB-00000001',b='VB-00000002'
 const edits={[a]:{template:'blank',cost:0,name:'Янтарь'},[b]:{template:'blank',cost:10,name:'Астра'}}
 assert.deepEqual(find({sort:'mana'},edits,'changed'),[a,b])
 assert.deepEqual(find({sort:'name'},edits,'changed'),[b,a])
 assert.deepEqual(find({sort:'expensive'},edits,'changed'),[b,a])
})
