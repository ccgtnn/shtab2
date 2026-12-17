import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readEdits,editedCard,searchCards,owners,trialSource,duplicate} from '../src/domain/edits.ts'
import {factions,classes} from '../src/domain/factions.ts'
import {catalog} from '../src/arena/catalog.ts'
const read=cards=>readEdits(JSON.stringify({version:1,cards}))
const id='VB-00000001',copy='VB-00000002'
test('all six factions offer two matching classes plus shared cards',()=>{
 assert.equal(Object.keys(factions).length,6)
 assert.equal(Object.keys(classes).length,12)
 for(const [faction,f] of Object.entries(factions)){
  assert.equal(f.classes.length,2)
  for(const job of [...f.classes,'shared']){
   const e=read({wanderer:{faction,job}})
   assert.equal(editedCard('wanderer',e).job,job)
  }
 }
 assert.equal(editedCard('eyra',{}).job,'mage')
 assert.equal(editedCard('giantHunter',{}).rarity,'epic')
 for(const patch of [{faction:'choir',job:'warrior'},{faction:'neutral',job:'mage'},{job:'constructor'},{rarity:'free'},{template:'blank'}])
   assert.throws(()=>read({wanderer:patch}))
})
test('new creature and spell travel to a focused trial without changing demo rosters',()=>{
 const e=read({[id]:{template:'blank',attack:4,health:6,cost:0,rarity:'legendary'},[copy]:{template:'fireball',name:'Вспышка'}})
 assert.equal(editedCard(id,e).legend,true)
 assert.equal(editedCard(copy,e).spell,'fireball')
 assert.equal(trialSource(copy,e),copy)
 assert.equal(catalog(e).length,33)
 assert.equal(catalog(e,id).at(-1).attack,4)
 assert.deepEqual(searchCards(e,'вспыш','custom'),[copy])
 for(const template of [id,'unknown','constructor',null])assert.throws(()=>read({[id]:{template}}))
})
test('duplicate retains rules and stats independently and never claims the source art',()=>{
 const e=read({eyra:{art:'06',attack:12}})
 e[id]=duplicate('eyra',e)
 const next=read(e)
 delete next.eyra
 assert.equal(editedCard(id,next).attack,12)
 assert.equal(editedCard(id,next).battlecry.kind,'frostWave')
 assert.equal(editedCard(id,next).art,'placeholder')
 assert.equal(owners(next).size,0)
 next[id].art='06'
 assert.throws(()=>read({...next,riftCub:{art:'06'}}))
 next[copy]=duplicate(id,next)
 delete next[id]
 assert.equal(editedCard(copy,read(next)).attack,12)
 assert.equal(owners(next).size,0)
})

test('class assignments and rarity also reach summoned units and every spell copy',()=>{
 const deck=catalog()
 const predator=deck.find(c=>c.cardId==='riftPredator')
 assert.equal(predator.job,'hunter')
 assert.equal(predator.rarity,'rare')
 assert.equal(predator.abilities.rattle.card.faction,'flawless')
 assert.equal(deck.filter(c=>c.spell==='silence'&&c.job==='shaman').length,4)
 assert.equal(editedCard('ombrax',{}).job,'warlock')
 assert.equal(editedCard('risenScout',{}).job,'deathKnight')
 const e=read({eyra:{faction:'neutral',job:'shared',rarity:'common',gold:true}})
 assert.equal(editedCard('eyra',e).legend,false)
 assert.equal(editedCard('eyra',e).profile.gold,true)
 assert.ok(searchCards({},'безмолвный хор','creature').includes('eyra'))
})
