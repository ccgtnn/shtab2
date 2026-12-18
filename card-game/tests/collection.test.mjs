import test from 'node:test'
import assert from 'node:assert/strict'
import {collection} from '../src/domain/collection.ts'
import {searchCards} from '../src/domain/edits.ts'
const find=(filters,edits={},group='all',query='')=>collection(edits,query,group,filters)
test('both views share the original catalog order and group search',()=>{
 for(const group of ['all','creature','spell','token','custom','changed'])
  assert.deepEqual(find({}, {}, group),searchCards({},'',group))
 assert.deepEqual(find({archetype:'ice',faction:'college',mana:'7',rarity:'legendary',ability:'cry'}, {},'creature','эйра'),['eyra'])
 assert.deepEqual(find({archetype:'hounds',faction:'college'}),[])
})
test('zero mana, edited rules, tribes and tokens are filtered on live values',()=>{
 const edits={wanderer:{cost:0,rarity:'epic',rules:{taunt:true,tribe:'beast'}}}
 assert.deepEqual(find({mana:'0',ability:'taunt',tribe:'beast',rarity:'epic'},edits,'changed'),['wanderer'])
 assert.deepEqual(find({tribe:'beast'},edits,'token'),['riftCub'])
 assert.deepEqual(find({ability:'rattle',tribe:'beast'}),['riftPredator'])
 assert.deepEqual(find({ability:'cry'}, {eyra:{rules:{rush:true}}},'all','eyra'),[])
 assert.deepEqual(find({ability:'taunt'},edits,'spell'),[])
})
test('sort by edited mana or Russian name without touching deck order',()=>{
 const edits={eyra:{cost:0,name:'Янтарь'},wanderer:{cost:10,name:'Астра'}}
 assert.deepEqual(find({sort:'mana'},edits,'changed'),['eyra','wanderer'])
 assert.deepEqual(find({sort:'name'},edits,'changed'),['wanderer','eyra'])
 assert.deepEqual(find({sort:'expensive'},edits,'changed'),['wanderer','eyra'])
})
