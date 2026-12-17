import test from 'node:test'
import assert from 'node:assert/strict'
import {editedCard,readEdits,duplicate} from '../src/domain/edits.ts'
import {deathPlan,strikeSound} from '../src/animation/cardCombat.ts'
import {Arena} from '../src/animation/arena.ts'
import {startStrike} from '../src/arena/strike.ts'
import {read} from '../src/arena/layout.ts'
import {presets} from '../src/animation/presets.ts'
const readCards=cards=>readEdits(JSON.stringify({version:1,cards}))
const effects={strikeFx:{visual:'heavy',sound:'metal'},deathFx:{visual:'B',sound:'burn'}}
test('combat profiles round-trip, copy independently and work for tokens',()=>{
 const edits=readCards({eyra:effects,riftCub:effects})
 const copy=duplicate('eyra',edits)
 copy.strikeFx.sound='off'
 copy.deathFx.visual='C'
 for(const id of ['eyra','riftCub']){
   const profile=editedCard(id,edits).profile
   assert.deepEqual(profile.strikeFx,effects.strikeFx)
   assert.deepEqual(profile.deathFx,effects.deathFx)
 }
 for(const invalid of [{strikeFx:[]},{deathFx:null},{strikeFx:{visual:'A'}},{deathFx:{sound:'metal'}},{strikeFx:{sound:'constructor'}},{deathFx:{extra:0}}])
   assert.throws(()=>readCards({eyra:invalid}))
 assert.throws(()=>readCards({bolt:effects}))
})
test('strike weight changes timing without changing damage or arena settings',()=>{
 const o=read(null,'phone')
 const a=new Arena(2)
 const card=editedCard('eyra',{eyra:effects})
 const id=a.insert(card,0,true)
 const points=a.shown.map((_,i)=>({x:i*50,y:50,r:20}))
 const target=a.enemyHero,hp=a.shown[target]
 const {hit}=startStrike(a,points,id,target,o)
 assert.equal(hit.params.dash,presets.heavy.dash)
 assert.equal(o.strikeWeight,1)
 assert.equal(hit.material,'flesh')
 assert.equal(strikeSound(hit,card),'metal')
 a.advance(299)
 assert.equal(a.shown[target],hp)
 a.advance(1)
 assert.equal(a.shown[target],hp-card.attack)
 assert.equal(strikeSound({...hit,direct:{block:true},material:'shield'},card),'shield')
 assert.equal(strikeSound(hit,editedCard('eyra',{eyra:{strikeFx:{sound:'off'}}})),'off')
})
test('death keeps legacy defaults and resolves independent overrides',()=>{
 assert.deepEqual(deathPlan(undefined,'C'),{visual:'C',sound:'off'})
 assert.equal(deathPlan(undefined,'A',true).sound,'break')
 assert.equal(deathPlan({visual:'B'},'A').sound,'mist')
 assert.deepEqual(deathPlan({visual:'off',sound:'burn'},'A'),{visual:'off',sound:'burn'})
 assert.equal(deathPlan({visual:'C',sound:'off'},'A',true).sound,'off')
})
