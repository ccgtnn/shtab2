import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {spellEligible,eligible} from '../src/arena/targets.ts'
import {destroyPool} from '../src/arena/destruction.ts'
import {abilities} from '../src/arena/inspect.ts'
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function setup(...ids){
 const g=new Match(ids.map(card))
 g.reset(2,ids.length,2)
 g.hand.setMana(10)
 return g
}
test('047 · live HP overrides attack and tracks wounds, healing and growth until the turn ends',()=>{
 const g=setup(47,61),a=g.arena,id=a.row(0)[1]
 g.states.grant(id,{attackBonus:3})
 a.hurt(id,2)
 assert.equal(a.power(id),8)
 assert.ok(g.cast(1,id))
 assert.equal(a.power(id),4)
 a.hurt(id,1)
 assert.equal(a.power(id),3)
 a.heal(id,1)
 assert.ok(g.cast(2,id))
 assert.equal(a.power(id),6)
 assert.match(abilities(g.states.get(id)),/атак/i)
 assert.ok(g.turn())
 assert.equal(a.power(id),8)
 assert.equal(a.maxHealth(id),8)
})
test('047 · attack override on enemy expires even though its owner did not end turn',()=>{
 const g=setup(47),a=g.arena,id=a.row(1)[0]
 assert.ok(g.cast(1,id))
 assert.equal(a.power(id),4)
 assert.ok(g.turn())
 assert.equal(a.power(id),3)
})
test('061 · protects from opposing targeted spells only, HP persists through next turn',()=>{
 const g=new Match([]),a=g.arena
 g.startDuel(Array(9).fill(card(61)),Array(9).fill(card(47)))
 const id=a.insert(card(38),0)
 a.hurt(id,1)
 g.hand.setMana(10)
 assert.ok(g.cast(1,id))
 assert.ok(spellEligible(g,id))
 assert.ok(g.cast(2,id))
 assert.equal(a.shown[id],5)
 assert.equal(a.maxHealth(id),6)
 assert.ok(g.turn())
 g.hand.setMana(10)
 assert.equal(g.cast(1,id),false)
 assert.equal(g.hand.mana,10)
 assert.equal(destroyPool(g,{target:'chosenUnit'},a.ownHero).length,0)
 assert.deepEqual(destroyPool(g,{target:'randomUnit'},a.ownHero),[id])
 assert.ok(eligible(g,id))
 assert.ok(g.turn())
 assert.equal(a.shown[id],5)
 assert.equal(a.maxHealth(id),6)
 assert.ok(g.turn())
 assert.ok(g.cast(1,id))
})
test('061 · spell protection follows the unit, expiry follows the caster',()=>{
 const g=setup(61),a=g.arena,id=a.row(0)[0]
 assert.ok(g.cast(1,id))
 assert.ok(a.takeControl(id,1))
 assert.equal(spellEligible(g,id),false)
 assert.ok(g.turn())
 assert.equal(spellEligible(g,id),false)
 assert.ok(g.turn())
 assert.ok(spellEligible(g,id))
 assert.equal(a.maxHealth(id),6)
})
test('silence, buff removal and rebirth remove temporary effects',()=>{
 for(const clear of ['silence','cleanse','revive']){
  const g=setup(61,47),a=g.arena,id=a.row(0)[0]
  assert.ok(g.cast(1,id)&&g.cast(2,id))
  g.states[clear](id,'buffs')
  assert.ok(a.takeControl(id,1))
  assert.ok(spellEligible(g,id))
  assert.equal(a.power(id),3)
 }
})
test('invalid target, innate ward and malformed steps cannot spend or enter the editor',()=>{
 for(const n of [47,61]){
  const g=setup(n),a=g.arena,id=a.row(1)[0]
  g.states.grant(id,{ward:true})
  for(const to of [-1,a.ownHero,a.enemyHero,id])assert.equal(g.cast(1,to),false)
  assert.equal(g.hand.mana,10)
  const r=structuredClone(card(n).recipe)
  r.effects[0].when='enter'
  assert.equal(validRecipe(r),false)
  r.effects[0].when='play'
  Object.assign(r.effects[0].steps[0],n===47?{from:'unknown'}:{enemyWard:'always'})
  assert.equal(validRecipe(r),false)
 }
})
test('047 · a reduction can be cleansed independently from buffs',()=>{
 const g=setup(47),a=g.arena,id=a.row(0)[0]
 a.hurt(id,3)
 g.states.grant(id,{attackBonus:2})
 assert.ok(g.cast(1,id))
 assert.equal(a.power(id),1)
 g.states.cleanse(id,'debuffs')
 assert.equal(a.power(id),5)
})
test('editor · max HP and target filters work independently of current damage',()=>{
 const c=card(47)
 c.recipe=structuredClone(c.recipe)
 Object.assign(c.recipe.effects[0].steps[0],{from:'maxHP',filter:{health:'wounded',side:'ally'}})
 assert.ok(validRecipe(c.recipe))
 const g=new Match([c])
 g.reset(1,1,1)
 const a=g.arena,id=a.row(0)[0]
 assert.equal(g.cast(1,id),false)
 a.hurt(id,2)
 assert.ok(g.cast(1,id))
 assert.equal(a.power(id),4)
 a.hurt(id,1)
 assert.equal(a.power(id),4)
})
test('061 · compatible with innate ward and independent protection from two casters',()=>{
 const g=setup(61),a=g.arena,id=a.row(1)[0]
 assert.ok(g.cast(1,id))
 g.states.protectFromEnemySpells(id,a.enemyHero)
 g.states.beginTurn(a.ownHero)
 assert.equal(spellEligible(g,id),false)
 g.states.grant(id,{ward:true})
 g.states.beginTurn(a.enemyHero)
 assert.equal(spellEligible(g,id),false)
 g.states.grant(id,{ward:false})
 assert.ok(spellEligible(g,id))
})
