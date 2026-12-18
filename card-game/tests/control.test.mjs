import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {read} from '../src/arena/layout.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {spellEligible} from '../src/arena/targets.ts'
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function setup(n,count=1,enemies=4){
 const g=new Match([card(n)])
 g.reset(count,1,enemies)
 layout(g)
 return g
}
function layout(g){
 g.layout(390,844,read(null,'phone'))
 g.field.advance(3000)
}
test('057 · current attack, protection and cancellation before payment, return to original slot',()=>{
 const g=setup(57),a=g.arena,row=a.row(1),[first,strong,id]=row
 for(const to of [a.ownHero,a.enemyHero,a.row(0)[0],strong,-1])assert.equal(g.cast(1,to),false)
 for(const key of ['barrier','cloak','ward']){
   g.states.grant(id,{[key]:true})
   assert.equal(g.cast(1,id),false)
   g.states.grant(id,{[key]:false})
 }
 assert.equal(g.hand.mana,6)
 assert.deepEqual(a.row(1),row)
 g.states.grant(id,{armor:4,attackBonus:1})
 a.hurt(id,1)
 assert.ok(g.cast(1,id))
 layout(g)
 assert.ok(g.canAttack(id))
 assert.equal(a.shown[id],1)
 assert.equal(g.states.get(id).armor,4)
 assert.equal(g.hand.mana,3)
 assert.deepEqual(a.row(1),[first,strong,row[3]])
 assert.ok(g.turn())
 assert.deepEqual(a.row(1),row)
 assert.equal(g.graveyard.length,0)
})
test('059 · strict comparison with current HP, no ready bonus, stays across turns',()=>{
 const g=setup(59),a=g.arena,[one,two]=a.row(1)
 a.hurt(one,1)
 assert.equal(spellEligible(g,one,card(59).recipe),false)
 assert.equal(g.cast(1,one),false)
 assert.ok(g.cast(1,two))
 layout(g)
 assert.equal(g.canAttack(two),false)
 assert.ok(g.turn()&&g.turn())
 assert.ok(a.friendly(two)&&g.canAttack(two))
})
test('full or empty rows block control, freezing still blocks immediate attack',()=>{
 for(const g of [setup(57,7),setup(59,1,0)]){
   assert.ok(g.reason(1))
   assert.equal(g.cast(1,g.arena.row(1)[0]),false)
   assert.equal(g.hand.mana,6)
 }
 const g=setup(57),id=g.arena.row(1)[0]
 g.states.freeze(id)
 assert.ok(g.cast(1,id))
 layout(g)
 assert.equal(g.canAttack(id),false)
})
test('093 · random choice at impact only, wounded priority for either owner, no new summon',()=>{
 for(const side of [0,1]){
  const g=setup(93,3,3),a=g.arena,rows=[a.row(0),a.row(1)]
  const source=rows[side][0],victim=rows[1-side][1]
  g.states.grant(source,card(93).abilities)
  a.hurt(victim,1)
  a.destroy(source)
  let rolls=0
  g.random=()=>{rolls++;return 0}
  const wave=new Aftermath(g,rows)
  assert.equal(rolls,0)
  wave.advance(g,4000)
  assert.ok(a.row(side).includes(victim))
  if(side)assert.ok(a.canTarget(victim))
  assert.equal(a.shown[victim],5)
  assert.equal(g.graveyard.length,1)
 }
})
test('control recipe rejects crossed triggers and invalid limits',()=>{
 for(const n of [57,59,93]){
  const r=structuredClone(card(n).recipe)
  assert.ok(validRecipe(r))
  const e=r.effects[0]
  e.when=n===93?'play':'death'
  assert.equal(validRecipe(r),false)
 }
 for(const limit of [-1,1.2,100,'invalid']){
   const r=structuredClone(card(57).recipe)
   r.effects[0].steps[0].limit=limit
   assert.equal(validRecipe(r),false)
 }
})
test('057 · multiple loans retain capacity, order and stats across a real seat change',()=>{
 const g=new Match([]),a=g.arena
 g.startDuel(Array(8).fill(card(38)),Array(9).fill(card(57)))
 for(let i=0;i<7;i++)a.insert(card(38),i)
 const row=a.row(0)
 assert.ok(g.turn())
 g.hand.setMana(10)
 layout(g)
 for(const [i,to] of [row[2],row[4]].entries()){
   assert.ok(g.cast(i+1,to))
   layout(g)
   assert.equal(a.spawnAfter(row[0],card(38)),undefined)
 }
 assert.ok(g.turn())
 layout(g)
 assert.deepEqual(a.row(0),row)
 assert.equal(a.room(0),0)
 assert.ok(g.canAttack(row[2]))
 assert.equal(g.graveyard.length,0)
})
test('057 · a killed unit with rebirth is a new life and does not return',()=>{
 const g=setup(57),a=g.arena,id=a.row(1)[0]
 g.states.grant(id,{rebirth:true})
 assert.ok(g.cast(1,id))
 layout(g)
 const rows=[a.row(0),a.row(1)]
 a.destroy(id)
 const wave=new Aftermath(g,rows)
 wave.advance(g,5000)
 assert.ok(g.turn())
 assert.equal(a.shown[id],1)
 assert.ok(a.friendly(id))
 assert.equal(g.graveyard[0].owner,a.enemyHero)
 const second=[a.row(0),a.row(1)]
 a.destroy(id)
 new Aftermath(g,second)
 assert.equal(g.graveyard[1].owner,a.ownHero)
})
test('093 · falls back to healthy units, skips barriers and respects silence and rebirth space',()=>{
 for(const mode of ['healthy','silenced','reserved','empty']){
  const g=setup(93,7,mode==='empty'?0:3),a=g.arena,rows=[a.row(0),a.row(1)]
  const source=rows[0][0]
  g.states.grant(source,{...card(93).abilities,rebirth:mode==='reserved'})
  if(mode==='silenced')g.states.silence(source)
  if(rows[1].length)g.states.grant(rows[1][2],{barrier:true})
  a.destroy(source)
  let rolls=0
  g.random=()=>{rolls++;return .999}
  const wave=new Aftermath(g,rows)
  wave.advance(g,5000)
  assert.equal(rolls,mode==='healthy'?1:0)
  assert.equal(a.row(0).length,['healthy','reserved'].includes(mode)?7:6)
  if(mode==='healthy')assert.ok(a.friendly(rows[1][1]))
 }
})
