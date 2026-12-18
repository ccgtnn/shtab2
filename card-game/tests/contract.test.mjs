import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {withdraw} from '../src/arena/handEffects.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {abilities} from '../src/arena/inspect.ts'
import {read} from '../src/arena/layout.ts'
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function setup(n,copies=1,reserve=5){
 const g=new Match([...Array(copies).fill(card(n)),...Array(reserve).fill(card(38))],100,[card(22)])
 g.reset(2,copies,3)
 g.hand.setMana(10)
 return g
}
function kill(g,id){
 const a=g.arena,rows=[a.row(0),a.row(1)]
 a.destroy(id)
 const wave=new Aftermath(g,rows)
 wave.advance(g,5000)
 wave.advance(g,5000)
}
test('017 · no payment for rejected targets and no reward before death',()=>{
 const g=setup(17),a=g.arena,id=a.row(1)[0]
 for(const to of [-1,a.ownHero,a.enemyHero,a.row(0)[0]])assert.equal(g.cast(1,to),false)
 for(const key of ['ward','barrier','cloak']){
  g.states.grant(id,{[key]:true})
  assert.equal(g.cast(1,id),false)
  g.states.grant(id,{[key]:false})
 }
 assert.equal(g.hand.mana,10)
 assert.ok(g.cast(1,id))
 assert.match(abilities(g.states.get(id)),/метка/i)
 kill(g,a.row(1)[1])
 assert.equal(g.hand.cards.length,0)
 kill(g,id)
 assert.equal(g.hand.cards.length,1)
})
test('017 · reward follows caster through control and seat change, separate from innate rattle',()=>{
 const g=new Match([]),a=g.arena
 g.startDuel(Array(10).fill(card(38)),Array(10).fill(card(17)))
 const id=a.insert(card(38),0)
 g.states.grant(id,{rattle:2})
 assert.ok(g.turn())
 const caster=g.duel.active
 assert.ok(g.cast(1,id))
 assert.ok(a.takeControl(id,0))
 assert.ok(g.turn())
 const before=caster.hand.cards.length,hp=a.shown[a.ownHero]
 kill(g,id)
 assert.equal(caster.hand.cards.length,before+1)
 assert.equal(a.shown[a.ownHero],hp-2)
})
test('017 · stacked marks pay once per cast and do not survive rebirth',()=>{
 const g=setup(17,2),id=g.arena.row(1)[0]
 g.states.grant(id,{rebirth:true})
 assert.ok(g.cast(1,id)&&g.cast(2,id))
 kill(g,id)
 assert.equal(g.hand.cards.length,2)
 assert.equal(g.arena.shown[id],1)
 kill(g,id)
 assert.equal(g.hand.cards.length,2)
})
test('017 · silence, debuff cleansing and bounce cancel reward',()=>{
 for(const mode of ['silence','cleanse','bounce']){
  const g=setup(17),a=g.arena,id=a.row(1)[0]
  assert.ok(g.cast(1,id))
  if(mode==='bounce')withdraw(g,id,0,[a.row(0),a.row(1)])
  else {g.states[mode](id,'debuffs');kill(g,id)}
  assert.equal(g.hand.cards.length,0)
  assert.equal(g.player.remaining,5)
 }
})
test('025 · draw first, then one playable discounted release spell for a frozen enemy hero or unit',()=>{
 for(const mode of ['none','ally','hero','unit','both']){
  const g=setup(25),a=g.arena
  if(mode==='ally')g.states.freeze(a.row(0)[0])
  if(mode==='hero'||mode==='both')g.states.freeze(a.enemyHero)
  if(mode==='unit'||mode==='both')g.states.freeze(a.row(1)[0])
  assert.equal(g.cast(1,a.enemyHero),false)
  assert.ok(g.cast(1))
  assert.equal(g.player.remaining,3)
  const bonus=!['none','ally'].includes(mode)
  assert.equal(g.hand.cards.length,bonus?3:2)
  if(!bonus)continue
  const {card:c,id}=g.hand.cards[2]
  assert.equal(c.cardId,card(22).cardId)
  assert.equal(c.kind,'spell')
  assert.notEqual(c,g.library[0])
  assert.equal(g.hand.cost(c),1)
  g.layout(390,844,read(null,'phone'))
  assert.ok(g.cast(id,a.enemyHero))
  g.advance(5000)
  assert.equal(a.shown[a.enemyHero],22)
 }
})
test('025 · two drawn cards have priority over the bonus in a crowded hand',()=>{
 const g=setup(25)
 g.states.freeze(g.arena.enemyHero)
 for(let i=0;i<8;i++)g.hand.add(card(38))
 assert.ok(g.cast(1))
 assert.equal(g.hand.cards.length,10)
 assert.ok(g.hand.cards.every(x=>x.card.kind==='creature'))
 assert.equal(g.player.remaining,3)
})
test('025 · lethal fatigue stops creation',()=>{
 const g=setup(25,1,0),a=g.arena
 g.states.grant(a.ownHero,{armor:0})
 a.hurtHero(a.ownHero,29)
 g.states.freeze(a.enemyHero)
 assert.ok(g.cast(1))
 assert.ok(a.closed)
 assert.equal(g.hand.cards.length,0)
})
test('017 and 025 · reject malformed effects and unsupported events',()=>{
 for(const n of [17,25]){
  const r=structuredClone(card(n).recipe),e=r.effects[0]
  e.when='death'
  assert.equal(validRecipe(r),false)
  e.when='play'
  Object.assign(e.steps[0],n===17?{amount:0}:{frozenBonus:'iceShard'})
  assert.equal(validRecipe(r),false)
 }
})
test('017 · regular attack and cleanup resolve the reward exactly once',()=>{
 const g=setup(17),a=g.arena,id=a.row(1)[2]
 for(const [w,h] of [[1440,900],[390,844]]){
  g.layout(w,h,read(null,w<h?'phone':'desktop'))
  g.field.advance(900)
 }
 assert.ok(g.cast(1,id))
 assert.ok(g.attack(a.row(0)[0],id))
 for(let i=0;i<12;i++)g.advance(500)
 assert.equal(g.graveyard.length,1)
 assert.equal(g.hand.cards.length,1)
 assert.equal(g.player.remaining,4)
})
test('025 · configured rewards resolve by release ID, with stat and art overrides from the library',()=>{
 for(const n of [21,22,42,43]){
  const crystal=card(25),spell={...card(n),cost:7,art:'placeholder'}
  crystal.recipe=structuredClone(crystal.recipe)
  crystal.recipe.effects[0].steps[0].frozenBonus=spell.cardId
  assert.ok(validRecipe(crystal.recipe))
  const g=new Match([crystal,card(38),card(38)],100,[spell])
  g.reset(0,1,1)
  g.states.freeze(g.arena.enemyHero)
  assert.ok(g.cast(1))
  const bonus=g.hand.cards.at(-1).card
  assert.equal(bonus.cardId,spell.cardId)
  assert.equal(bonus.cost,7)
  assert.equal(bonus.art,'placeholder')
 }
})
