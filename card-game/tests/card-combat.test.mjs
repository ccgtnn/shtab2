import test from 'node:test'
import assert from 'node:assert/strict'
import {editedCard,readEdits,duplicate} from '../src/domain/edits.ts'
import {CreatureStates} from '../src/domain/creatureStates.ts'
import {deathPlan} from '../src/animation/cardCombat.ts'
import {Arena} from '../src/animation/arena.ts'
import {materialFor,contactSound} from '../src/animation/material.ts'
import {startStrike} from '../src/arena/strike.ts'
import {read} from '../src/arena/layout.ts'
import {presets} from '../src/animation/presets.ts'
const readCards=cards=>readEdits(JSON.stringify({version:1,cards}))
const effects={material:'stone',deathFx:{visual:'B',sound:'burn'}}
test('material and death survive copying, token edits and validation',()=>{
 const edits=readCards({eyra:effects,riftCub:effects})
 const copy=duplicate('eyra',edits)
 assert.equal(copy.material,'stone')
 copy.deathFx.visual='C'
 for(const id of ['eyra','riftCub']){
   const card=editedCard(id,edits)
   assert.equal(card.material,'stone')
   assert.deepEqual(card.profile.deathFx,effects.deathFx)
 }
 for(const invalid of [{material:'constructor'},{material:1},{strikeFx:[]},{deathFx:null},{deathFx:{sound:'metal'}},{deathFx:{extra:0}}])
   assert.throws(()=>readCards({eyra:invalid}))
 assert.throws(()=>readCards({bolt:{material:'stone'}}))
})
test('v15 attack overrides are retired without assigning the attacker a material',()=>{
 const strikeFx={visual:'heavy',sound:'metal'}
 assert.deepEqual(readCards({eyra:{strikeFx}}),{})
 assert.deepEqual(readCards({eyra:{strikeFx,name:'Имя',...effects}}),{eyra:{name:'Имя',...effects}})
})
function launch(material,defense={},weight=1){
 const states=new CreatureStates(),a=new Arena(2,states)
 const id=a.insert(editedCard('eyra',{eyra:{material:'metal'}}),0,true)
 const target=a.spawnAfter(a.row(1)[0],editedCard('wanderer',{wanderer:{material}}))
 states.grant(target,defense)
 const points=a.shown.map((_,i)=>({x:i*50,y:50,r:20}))
 const o={...read(null,'phone'),strikeWeight:weight}
 const {hit}=startStrike(a,points,id,target,o)
 return hit
}
test('one attacker uses target materials and global weight, regardless of slot',()=>{
 for(const [key,tone] of Object.entries({flesh:'flesh',metal:'metal',stone:'stone',energy:'shield'})){
   const hit=launch(key)
   assert.equal(hit.material,tone)
   assert.equal(hit.params.dash,presets.medium.dash)
 }
 assert.equal(launch('stone',{},2).times.contact,300)
 assert.equal(launch('metal',{},0).times.contact,160)
 assert.equal(materialFor('12'),'metal')
 assert.equal(materialFor('08'),'stone')
 assert.equal(materialFor('unknown'),'flesh')
})
test('divine shield takes priority over armor, armor over the target material',()=>{
 const protectedHit=launch('stone',{divine:true,armor:2})
 assert.equal(contactSound(protectedHit.material,protectedHit.direct),'shield')
 assert.equal(protectedHit.direct.armor,0)
 const armored=launch('stone',{armor:2})
 assert.equal(contactSound(armored.material,armored.direct),undefined)
 assert.equal(contactSound('metal',launch('metal').direct),'metal')
})
test('death keeps legacy defaults and resolves independent overrides',()=>{
 assert.deepEqual(deathPlan(undefined,'C'),{visual:'C',sound:'off'})
 assert.equal(deathPlan(undefined,'A',true).sound,'break')
 assert.equal(deathPlan({visual:'B'},'A').sound,'mist')
 assert.deepEqual(deathPlan({visual:'off',sound:'burn'},'A'),{visual:'off',sound:'burn'})
 assert.equal(deathPlan({visual:'C',sound:'off'},'A',true).sound,'off')
})

import {kinds} from '../src/animation/death.ts'
import {variants,preset,validActionFx} from '../src/domain/actionFx.ts'
import {endings} from '../src/domain/combatFx.ts'

test('every sandbox death survives card edits and both action layers with its paired voice',()=>{
  assert.deepEqual(Object.keys(endings),['A','B','C',...kinds])
  assert.deepEqual(variants.destroy,endings)
  for(const kind of kinds){
    const deathFx={visual:kind,sound:kind}
    assert.deepEqual(readCards({eyra:{deathFx}}).eyra.deathFx,deathFx)
    assert.equal(deathPlan({visual:kind},'A').sound,kind)
    assert.equal(deathPlan({visual:kind,sound:'off'},'A').sound,'off')
    const effect={...preset('destroy'),variant:kind}
    assert.ok(validActionFx({...effect,extra:{at:'impact',effect}}))
  }
})
