import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {read} from '../src/arena/layout.ts'
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
import {copyPool} from '../src/arena/cardCopy.ts'
import {newCopy} from '../src/domain/effects/cardCopy.ts'
function setup(...cards){
 const g=new Match(cards.map(card))
 g.reset(1,cards.length,1)
 g.hand.setMana(10)
 g.layout(390,844,read(null,'phone'))
 g.states.grant(g.arena.ownHero,{armor:0})
 return g
}
function advance(g){for(let i=0;i<10;i++)g.advance(800)}
test('052 · partial healing, capped healing and zero healing',()=>{
 const g=setup(52),a=g.arena,[id]=a.row(0)
 a.insert(card(52),0)
 a.hurt(id,3)
 assert.equal(a.heal(id,1),1)
 assert.deepEqual([a.shown[id],a.maxHealth(id)],[3,5])
 assert.equal(a.heal(id,5),2)
 assert.equal(a.heal(id,5),0)
 assert.deepEqual([a.shown[id],a.maxHealth(id)],[7,7])
})
test('052 · self included, multiple sources use the same restoration, silence and death disable listeners',()=>{
 const g=setup(52),a=g.arena,id=a.insert(card(52),0),other=a.insert(card(52),1)
 a.hurt(id,2)
 a.heal(id,2)
 assert.equal(a.maxHealth(id),14)
 g.states.silence(other)
 a.hurt(id,1)
 a.heal(id,1)
 assert.equal(a.maxHealth(id),15)
 a.hurt(id,15)
 a.hurt(other,1)
 a.heal(other,1)
 assert.equal(a.maxHealth(other),10)
})
test('052 · ignore opposing units and heroes, follow owner after passing the board',()=>{
 const g=setup(52),a=g.arena,[enemy]=a.row(1)
 a.insert(card(52),0)
 for(const id of [enemy,a.ownHero]){
  const before=a.maxHealth(id)
  a.hurt(id,1)
  a.heal(id,1)
  assert.equal(a.maxHealth(id),before)
 }
 a.passBoard()
 a.hurt(a.row(1)[1],1)
 a.heal(a.row(1)[1],1)
 assert.equal(a.maxHealth(a.row(1)[1]),5)
})
test('026 · private until triggered, duplicate costs nothing, reset clears secrets',()=>{
 const g=setup(26,26),a=g.arena,h=a.ownHero
 assert.ok(g.cast(1))
 assert.match(g.reason(2),/уже активен/)
 assert.equal(g.cast(2),false)
 assert.equal(g.hand.mana,6)
 assert.doesNotMatch(g.history.lines().join(' '),/Криокапсула/)
 const pool=()=>copyPool(g,{...newCopy(),from:'history',order:'latest'},false)
 assert.equal(pool().length,0)
 a.hurtHero(h,21)
 assert.equal(g.secrets.count(h),1)
 a.hurtHero(h,1)
 assert.equal(a.shown[h],8)
 assert.equal(pool()[0].name,'Криокапсула')
 assert.match(g.history.lines().join(' '),/Криокапсула/)
 assert.ok(g.cast(2))
 g.reset(1,2,1)
 assert.equal(g.secrets.count(h),0)
 assert.ok(!g.states.get(h).damageGuard)
})
test('026 · armor absorbs, then contact triggers, next spell blocked, expires at turn end',()=>{
 const g=setup(26,41,41,41),a=g.arena,h=a.ownHero
 a.hurtHero(h,22)
 g.states.grant(h,{armor:3})
 assert.ok(g.cast(1))
 assert.ok(g.cast(2,h))
 advance(g)
 assert.equal(g.secrets.count(h),1)
 assert.ok(g.cast(3,h))
 assert.equal(g.secrets.count(h),1)
 advance(g)
 assert.equal(g.secrets.count(h),0)
 assert.ok(g.states.canFreeze(h))
 assert.ok(g.cast(4,h))
 advance(g)
 assert.equal(a.shown[h],5)
 assert.ok(g.turn())
 assert.equal(g.states.damage(h,2,5).hp,2)
})
test('026 · lethal damage is never undone',()=>{
 const g=setup(26),a=g.arena,h=a.ownHero
 g.cast(1)
 a.hurtHero(h,30)
 assert.equal(a.shown[h],0)
 assert.ok(!g.states.get(h).damageGuard)
 assert.equal(g.secrets.count(h),1)
})
test('026 · secret stays with its owner through duel turns',()=>{
 const g=setup(26),a=g.arena
 g.startDuel(Array(9).fill(card(26)),Array(9).fill(card(41)))
 const h=a.ownHero
 g.hand.setMana(10)
 assert.ok(g.cast(g.hand.cards[0].id))
 assert.ok(g.turn())
 assert.equal(h,a.enemyHero)
 a.hurtHero(a.ownHero,25)
 assert.equal(g.secrets.count(h),1)
 a.hurtHero(h,29)
 assert.equal(g.states.damage(h,2,1).hp,0)
 assert.ok(g.turn())
 assert.equal(g.states.damage(h,2,1).hp,2)
})
test('026 and 052 · reject malformed thresholds, multipliers, targets and triggers',()=>{
 for(const n of [26,52]){
  const r=structuredClone(card(n).recipe),e=r.effects[0],s=e.steps[0]
  const key=n===26?'threshold':'amount'
  for(const v of [0,-1,100,1.1,'2']){
   s[key]=v
   assert.equal(validRecipe(r),false)
  }
  s[key]=2
  assert.ok(validRecipe(r))
  e.when=n===26?'enter':'allyFull'
  assert.equal(validRecipe(r),false)
  e.when=n===26?'play':'allyHealed'
  s.target='ownHero'
  assert.equal(validRecipe(r),false)
 }
})
test('026 · combat reserves loss before impact but only reveals on contact',()=>{
 const g=setup(26),a=g.arena,h=a.ownHero
 a.hurtHero(h,20)
 assert.ok(g.cast(1))
 a.passBoard()
 assert.ok(a.attack(a.row(0)[0],h))
 const t=a.tracks[0].times.contact
 a.advance(t-1)
 assert.equal(g.secrets.count(h),1)
 a.advance(1)
 assert.equal(g.secrets.count(h),0)
 assert.equal(a.shown[h],7)
 assert.ok(g.states.get(h).damageGuard)
})
test('026 · fatigue triggers protection and cannot bypass it',async()=>{
 const {fatigue}=await import('../src/arena/draw.ts')
 const g=setup(26),a=g.arena,h=a.ownHero
 a.hurtHero(h,20)
 g.cast(1)
 assert.equal(fatigue(g,{fatigue:2},h),2)
 assert.equal(fatigue(g,{fatigue:3},h),0)
 assert.equal(a.shown[h],8)
})
