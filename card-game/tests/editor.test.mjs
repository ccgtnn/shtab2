import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readEdits,editedCard,searchCards} from '../src/domain/edits.ts'
import {catalog} from './legacyDeck.ts'
const read=cards=>readEdits(JSON.stringify({version:1,cards}))
test('edits follow ids, reach every copy and nested token without touching originals',()=>{
 const edits=read({silence:{cost:0},damagedGolem:{health:8,name:'Латунь'},wanderer:{attack:0,art:'12',color:'Фиолетовый'}})
 const deck=catalog(edits)
 assert.equal(deck.filter(c=>c.spell==='silence'&&c.cost===0).length,4)
 const token=deck.find(c=>c.cardId==='harvestGolem').abilities.rattle.card
 assert.equal(token.name,'Латунь')
 assert.equal(token.health,8)
 assert.equal(deck[0].attack,0)
 assert.equal(deck[0].profile.color,'Фиолетовый')
 assert.equal(catalog()[0].attack,2)
 assert.equal(editedCard('damagedGolem',{}).health,1)
})
test('reject partial, unknown and unsafe editor data before applying',()=>{
 for(const value of [{eyra:{cost:11}},{eyra:{health:0}},{wanderer:{cost:1.5}},{bolt:{attack:1}},
 {constructor:{}},{unknown:{}},{bolt:{name:'  '}},{eyra:{art:'bad'}},{silence:{spell:'meteor'}},{eyra:{gold:1}}])
 assert.throws(()=>read(value))
 assert.throws(()=>readEdits('{"version":3,"cards":{}}'))
})
test('filters use current names and exclude all retired slots',()=>{
 const e=read({eyra:{name:'Новая Эйра'},'VB-12345678':{template:'blank',name:'Новая карта'}})
 assert.deepEqual(searchCards(e,'новая','creature'),['VB-12345678'])
 assert.equal(searchCards(e,'','token').length,0)
 assert.equal(searchCards(e,'','spell').length,0)
 assert.equal(searchCards(e,'','changed').length,1)
 assert.equal(searchCards(e,'','creature').length,1)
})

import {owners,availableArt,trialSource} from '../src/domain/edits.ts'
test('temporary portraits are shared, explicit artwork is unique even for tokens',()=>{
 const edits=read({wanderer:{art:'06'},riftCub:{art:'13'}})
 assert.equal(owners({}).size,0)
 assert.equal(owners(edits).get('06'),'wanderer')
 assert.ok(!availableArt(edits,'eyra').includes('06'))
 assert.ok(availableArt(edits,'wanderer').includes('06'))
 assert.throws(()=>read({eyra:{art:'13'},riftCub:{art:'13'}}),/13/)
 edits.wanderer.art='12'
 assert.ok(availableArt(edits,'eyra').includes('06'))
 delete edits.wanderer
 assert.ok(availableArt(edits,'eyra').includes('12'))
})
test('retired links no longer resolve a card or a summoner',()=>{
 assert.equal(trialSource('riftCub'),undefined)
 assert.equal(trialSource('damagedGolem'),undefined)
 assert.equal(trialSource('gateDefender'),undefined)
 assert.equal(trialSource('eyra'),undefined)
 assert.equal(trialSource('constructor'),undefined)
})

test('claimed portrait disappears from all temporary uses and is restored on release',()=>{
 const e=read({eyra:{art:'12'}})
 assert.equal(editedCard('steelGuard',e).art,'placeholder')
 assert.deepEqual(catalog(e).filter(c=>c.art==='12').map(c=>c.cardId),['eyra'])
 delete e.eyra
 assert.equal(editedCard('steelGuard',e).art,'12')
 const token=editedCard('harvestGolem',read({wanderer:{art:'08'}})).abilities.rattle.card
 assert.equal(token.art,'placeholder')
})
