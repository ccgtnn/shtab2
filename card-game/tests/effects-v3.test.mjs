import {Aftermath} from '../src/arena/aftermath.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {creatureDraft} from '../src/domain/effects/upgrade.ts'
import {supported} from '../src/domain/effects/runtime.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {collection} from '../src/domain/collection.ts'
import {bonuses,continuousEffects} from '../src/domain/auras.ts'
import {CreatureStates} from '../src/domain/creatureStates.ts'
import {cardText} from '../src/arena/inspect.ts'
import {Match} from '../src/arena/match.ts'

const id='VB-12345678'
const imported=edit=>readEdits(JSON.stringify({version:2,cards:{[id]:edit}}))
const empty={version:3,keywords:[],effects:[],auras:[]}
const unit={kind:'creature'}
const load=recipe=>editedCard(id,imported({template:'blank',recipe}))
const armor=amount=>({action:'armor',target:'ownHero',amount})

test('79 release prototypes round-trip, creature upgrades preserve text and original data',()=>{
 let total=0
 for(const c of cards){
  const edit=prototypeFor(c)
  if(!edit)continue
  const before=structuredClone(edit)
  const old=editedCard(id,imported(edit))
  const recipe=old.kind==='creature'?creatureDraft(edit.recipe):edit.recipe
  const next=editedCard(id,imported({...edit,recipe}))
  assert.equal(cardText(next),cardText(old),c.id)
  assert.deepEqual(edit,before)
  total++
 }
 assert.equal(total,79)
})

test('migration preserves independent properties and legacy implicit Beast scope',()=>{
 const draft=creatureDraft({version:2,keywords:['taunt'],effects:[],passive:{tribe:'spore',armor:2,spellPower:3,aura:'beastCharge'}})
 assert.deepEqual(draft.passive,{tribe:'spore',armor:2,spellPower:3})
 const edit=imported({template:'blank',recipe:draft})
 assert.ok(collection(edit,'','all',{ability:'aura'}).includes(id))
 assert.match(cardText(editedCard(id,edit)),/Ваши Звери обладают Рывком/)
})

test('v3 rejects mixed schemas, invalid targets, amounts and unsupported events',()=>{
 for(const override of [{version:4},{version:2},{auras:undefined},{passive:{aura:'beastCharge'}},
  {effects:[{when:'play',steps:[armor(1)]}]},{effects:[{when:'selfDamaged',steps:[{action:'draw',target:'deck',amount:1}]}]},
  {effects:[{when:'enter',steps:[{action:'damage',target:'chosenUnit',amount:2},armor(1)]}]},
  {auras:Array(9).fill({kind:'beastCharge'})}])assert.equal(supported(unit,{...empty,...override}),false)
 for(const a of [{kind:'tax',amount:0},{kind:'discount',amount:1,target:'all'},{kind:'otherBeasts',attack:100},
  {kind:'void',attack:2},{kind:'beastCharge',self:1},{kind:'beastCharge',target:'bad'},{kind:'constructor'}])
  assert.equal(supported(unit,{...empty,auras:[a]}),false)
 assert.equal(supported({kind:'spell',spell:'spark'},empty),false)
})

test('multiple auras on one source respect tribe, self, adjacency, silence and removal',()=>{
 const states=new CreatureStates(),row=[1,2,3,4]
 const card=load({...empty,auras:[{kind:'otherBeasts',target:'spore',attack:2,self:true},
  {kind:'beastCharge',self:false,target:'all'},{kind:'neighbors',attack:1},{kind:'otherBeasts',target:'all',attack:3}]})
 states.grant(2,card.abilities)
 const get=(id,tribe)=>bonuses(row,id,{tribe},states)
 assert.deepEqual(get(2,'spore'),{attack:2,charge:false})
 assert.deepEqual(get(1,'spore'),{attack:6,charge:true})
 assert.deepEqual(get(4),{attack:3,charge:true})
 states.silence(1)
 assert.equal(get(1,'spore').attack,6)
 row.splice(1,1)
 assert.deepEqual(get(1,'spore'),{attack:0,charge:false})
 row.push(2)
 states.silence(2)
 assert.deepEqual(get(4),{attack:0,charge:false})
})

test('stacked continuous modifiers exclude all own health bonuses',()=>{
 const states=new CreatureStates()
 states.grant(1,load({...empty,auras:[{kind:'void',attack:1,health:2},{kind:'void',attack:1,health:3},
  {kind:'discount',amount:2},{kind:'tax',amount:1},{kind:'tax',amount:2}]}).abilities)
 states.grant(2,{aura:{kind:'void',attack:1,health:4}})
 const a=continuousEffects([1,2],states)
 assert.deepEqual([a.spawnHealth(1),a.spawnHealth(2),a.spawnHealth(3),a.discount,a.tax,a.immune],[4,5,9,2,3,true])
})

test('multiple death blocks use one owner queue and self damage reactions stack',()=>{
 const effects=['death','selfDamaged','death','selfDamaged'].map((when,i)=>({when,steps:[armor(i+1)]}))
 const c=load({...empty,effects})
 assert.deepEqual(c.abilities.rattle.actions.map(a=>a.step.amount),[1,3])
 const g=new Match([]),a=g.arena
 g.reset(2,0,2)
 for(const side of [0,1]){
  const hero=side?a.enemyHero:a.ownHero
  const target=a.spawnAfter(a.row(side)[0],c)
  g.states.grant(target,c.abilities)
  const previous=g.states.get(hero).armor??0
  g.states.onDamage(target)
  assert.equal(g.states.get(hero).armor,previous+6)
  const rows=[a.row(0),a.row(1)]
  a.destroy(target)
  const queue=new Aftermath(g,rows)
  queue.advance(g,400)
  assert.equal(g.states.get(hero).armor,previous+7)
  queue.advance(g,2000)
  assert.equal(g.states.get(hero).armor,previous+10)
 }
})
