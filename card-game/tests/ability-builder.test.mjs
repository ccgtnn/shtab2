import test from 'node:test'
import assert from 'node:assert/strict'
import {readEdits,editedCard,duplicate} from '../src/domain/edits.ts'
import {catalog} from '../src/arena/catalog.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {toRules} from '../src/domain/abilityBuilder.ts'
const id='VB-1234ABCD'
const edits=(rules,template='blank')=>readEdits(JSON.stringify({version:1,cards:{[id]:{template,rules}}}))
test('builder validates triggers, numeric bounds, incompatible keywords and token links',()=>{
 for(const rules of [{charge:true,rush:true},{unknown:1},{cry:'heal'},{cry:'heal',cryValue:0},{aura:'void',auraValue:2},{rattle:'summon',count:8,token:'riftCub'},{rattle:'summon',count:1,token:'eyra'},{spellPower:-1},{divine:'yes'},{spell:'bolt',damage:4}])
   assert.throws(()=>edits(rules))
 assert.throws(()=>edits({poison:true},'bolt'))
 assert.throws(()=>readEdits(JSON.stringify({version:1,cards:{riftCub:{rules:{rattle:'summon',token:'riftCub',count:2}}}})))
})
test('existing cards round trip through the builder without losing effects',()=>{
 for(const card of catalog()){
  const rules=toRules(card)
  const c=editedCard(card.cardId,readEdits(JSON.stringify({version:1,cards:{[card.cardId]:{rules}}})))
  if(card.kind==='spell')assert.equal(c.spell,card.spell)
  else{
   assert.deepEqual(c.abilities??{},card.abilities??{})
   assert.deepEqual(c.battlecry,card.battlecry)
   assert.equal(c.tribe,card.tribe)
  }
 }
})
test('custom card combines a targeted cry, keywords, aura and token in the actual match',()=>{
 const rules={tribe:'beast',charge:true,windfury:true,poison:true,divine:true,cry:'heal',cryValue:5,
  aura:'neighbors',auraValue:3,rattle:'summon',count:2,token:'riftCub'}
 const e=edits(rules),deck=catalog(e,id),m=new Match(deck)
 const dupe=duplicate(id,e)
 assert.deepEqual(dupe.rules,rules)
 assert.notEqual(dupe.rules,e[id].rules)
 m.reset(2,0,2)
 m.hand.add(deck.at(-1))
 const a=m.arena
 a.hurtHero(a.ownHero,8)
 const hp=a.shown[a.ownHero],neighbor=a.row(0)[0],power=a.power(neighbor)
 const layout=()=>m.layout(1280,720,read(null,'desktop'))
 const b=layout(),point=m.field.expanded()[0]
 m.motion.place(m.hand.cards,b.hand,b.cards)
 assert.ok(m.aim(1,point,false,b)&&m.drop(point,b))
 layout();m.play.advance(5000);m.advance(1)
 assert.ok(m.chooseCry(a.ownHero))
 assert.equal(a.shown[a.ownHero],hp+5)
 const state=m.states.get(a.row(0)[0])
 assert.ok(state.charge&&state.windfury&&state.divine&&state.poison)
 assert.equal(state.rattle.card.cardId,'riftCub')
 assert.equal(a.power(neighbor),power+3)
})
test('spell damage is per card and stacks once with spell power',()=>{
 const e=edits({spell:'bolt',damage:7},'fireball'),deck=catalog(e,id),m=new Match(deck)
 m.reset(1,0,1);m.hand.add(deck.at(-1))
 m.layout(390,844,read(null,'phone'))
 m.states.grant(m.arena.row(0)[0],{spellPower:2})
 const target=m.arena.enemyHero,before=m.arena.shown[target]
 assert.ok(m.cast(1,target))
 m.advance(5000)
 assert.equal(m.arena.shown[target],before-9)
 assert.equal(deck.at(-1).spell,'bolt')
 assert.equal(deck.find(c=>c.cardId==='fireball').spell,'fireball')
})
test('token trial restores the summon only in the trial deck',()=>{
 const e={harvestGolem:{rules:{taunt:true}},damagedGolem:{attack:7}}
 const source=deck=>deck.find(c=>c.cardId==='harvestGolem').abilities
 const a=source(catalog(e,'harvestGolem','damagedGolem'))
 assert.equal(a.taunt,true)
 assert.equal(a.rattle.card.attack,7)
 assert.deepEqual(source(catalog(e)),{taunt:true})
})

test('aura target round trips independently of source tribe and rejects misplaced filters',()=>{
 for(const auraTarget of ['beast','spore','void','all']){
  for(const base of [{aura:'beastCharge'},{aura:'otherBeasts',auraValue:2}]){
   const rules={tribe:'spore',...base,auraTarget}
   assert.deepEqual(toRules(editedCard(id,edits(rules))),rules)
   const recipe={version:2,keywords:[],effects:[],passive:rules}
   const saved=readEdits(JSON.stringify({version:2,cards:{[id]:{template:'blank',recipe}}}))
   assert.deepEqual(toRules(editedCard(id,saved)),rules)
   assert.deepEqual(duplicate(id,saved).recipe,recipe)
  }
 }
 for(const rules of [{auraTarget:'spore'},{aura:'beastCharge',auraTarget:'bad'},
  {aura:'discount',auraValue:1,auraTarget:'beast'},{aura:'neighbors',auraValue:1,auraTarget:'all'}])
  assert.throws(()=>edits(rules))
})
