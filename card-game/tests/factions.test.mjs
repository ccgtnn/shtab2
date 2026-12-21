import {reinforcementEdits} from '../src/release/reinforcements.ts'
import {second} from '../src/release/second.ts'
import {library,firstPrototype,localEdits,inGroup,changed} from "../src/editor/library.ts"
import test from 'node:test'
import assert from 'node:assert/strict'
import {legacyHomes} from '../src/domain/legacyIdentity.ts'
import {readEdits,duplicate,editedCard,searchCards} from '../src/domain/edits.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {collection} from '../src/domain/collection.ts'
import {catalog} from '../src/arena/catalog.ts'
const read=(cards,version=2)=>readEdits(JSON.stringify({version,cards}))
const id='VB-11110000'
test('all legacy classes map to one faction, preserving art and manual tint',()=>{
 const groups=['protectorate','choir','flawless','captains','growth','void']
 for(const [i,[job,expected]] of Object.entries(legacyHomes).entries()){
   const e=read({wanderer:{job,faction:groups[Math.floor(i/2)],art:'06',color:'Багровый'}},1)
   assert.deepEqual(e.wanderer,{faction:expected,art:'06',color:'Багровый'})
   assert.deepEqual(read(e),e)
   assert.equal(editedCard('wanderer',e).profile.manualColor,true)
 }
 assert.equal(read({wanderer:{faction:'growth',job:'shared'}},1).wanderer.faction,'growth')
 assert.equal(read({wanderer:{faction:'growth'}}).wanderer.faction,'growth')
})
test('reject mixed formats, unknown fields and archetypes from another faction',()=>{
 for(const patch of [{job:'mage'},{school:'air'},{faction:'choir'},{faction:'arcanum',archetype:'ice'},{archetype:'constructor'}])
   assert.throws(()=>read({wanderer:patch}))
 assert.throws(()=>read({fireball:{school:'lava'}}))
})
test('spell school is independent of path and passes through filters, copies and battle',()=>{
 const e=read({fireball:{faction:'college',archetype:'ice',school:'fire'}})
 e[id]=duplicate('fireball',e)
 assert.equal(catalog(read(e),id).at(-1).school,'fire')
 assert.deepEqual(collection(e,'огонь','spell',{archetype:'ice',school:'fire'}),['fireball',id])
 assert.deepEqual(collection(e,'','creature',{school:'none'}),[])
 assert.equal(collection(e,'','spell',{school:'none'}).length,7)
})
test('release templates retain source code and enter the arena under independent IDs',()=>{
 const templates=cards.filter(prototypeFor)
 assert.equal(templates.length,94)
 for(const c of templates){
  const e=read({[id]:prototypeFor(c)})
  const trial=catalog(e,id).at(-1)
  assert.equal(trial.cardId,id)
  assert.equal(trial.name,c.name)
  assert.deepEqual(searchCards(e,c.id,'custom'),[id])
  assert.equal(duplicate(id,e).releaseId,c.id)
 }
 assert.equal(prototypeFor(cards[61]).faction,'arcanum')
})

test('editor · release defaults stay out of exports and unrelated trial decks',()=>{
 const saved={[id]:{template:'blank',name:'Моя карта'},eyra:{name:'Архив'}}
 const edits=library(saved)
 const visible=collection(edits,'','all',{}).filter(k=>inGroup(k,'all',edits))
 assert.equal(visible.length,95+second.active.size+Object.keys(reinforcementEdits).length)
 assert.ok(visible.includes(id)&&!visible.includes('eyra'))
 assert.ok(inGroup('eyra','archive',edits))
 assert.equal(changed(firstPrototype,edits),false)
 assert.deepEqual(localEdits(edits),saved)
 const trial=read(localEdits(edits,firstPrototype))
 assert.equal(Object.keys(trial).length,3)
 assert.equal(editedCard(firstPrototype,trial).name,editedCard(firstPrototype,edits).name)
 edits[firstPrototype]={...edits[firstPrototype],name:'Моя версия'}
 assert.ok(changed(firstPrototype,edits))
 assert.equal(library(read(localEdits(edits)))[firstPrototype].name,'Моя версия')
 assert.notEqual(library({})[firstPrototype].name,'Моя версия')
})
