import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {originals} from '../src/release/library.ts'
import {duplicate,editedCard,readEdits} from '../src/domain/edits.ts'
import {cardText} from '../src/arena/inspect.ts'

const key=n=>'VB-B2000'+String(n).padStart(3,'0')
const card=n=>editedCard(key(n),originals)
const setup=()=>{
 const g=new Match([card(3),card(12)])
 g.reset(1,2,4)
 g.layout(390,844,read(null,'phone'))
 return g
}
const play=(g,n)=>g.equip(g.hand.cards[n].id)
function finish(g){
 g.advance(4000)
 g.layout(390,844,read(null,'phone'))
 g.field.advance(1000)
}
test('seven equipment prototypes survive export, copy and automatic text',()=>{
 for(const n of [1,3,7,12,18,72,73]){
  const id=key(n),copy=duplicate(id,originals)
  const saved=readEdits(JSON.stringify({version:2,cards:{[id]:copy}}))
  const text=cardText(editedCard(id,saved))
  assert.ok(text.length>15)
  assert.equal(text,cardText(card(n)))
 }
})
test('reject invalid durability, cross-kind actions and extra fields',()=>{
 const id=key(3),base=originals[id]
 const load=patch=>readEdits(JSON.stringify({version:2,cards:{[id]:{...base,...patch}}}))
 for(const durability of [0,-1,100,1.2,'1'])assert.throws(()=>load({durability}))
 for(const patch of [{health:2},{rules:{}},{recipe:card(1).recipe},{recipe:{...base.recipe,equipment:[{kind:'excess',amount:1,x:2}]}}])assert.throws(()=>load(patch))
})
test('equip pays once at full board, replacement cannot refresh, armor and counter resolve once',()=>{
 const g=setup(),a=g.arena,h=a.ownHero
 g.reset(7,2,4)
 g.layout(1280,720,read(null))
 assert.equal(g.canAttack(h),false)
 assert.ok(play(g,0))
 assert.equal(g.hand.mana,4)
 assert.equal(g.played.length,1)
 assert.equal(a.power(h),2)
 assert.ok(g.attack(h,a.enemyHero))
 finish(g)
 assert.equal(g.gear.slot(0).remaining,1)
 assert.equal(a.hp[a.enemyHero],22)
 assert.equal(g.states.get(h).armor,4)
 assert.ok(play(g,0))
 assert.equal(a.power(h),3)
 assert.equal(g.canAttack(h),false)
 g.reset()
 assert.equal(a.power(a.ownHero),0)
})
test('conditional aura, team buff and scrap trigger honor silence and replacement',()=>{
 const g=setup(),a=g.arena
 const [recruit,captain,scrap]=[1,7,72].map(n=>a.insert(card(n),0))
 g.layout(390,844,read(null,'phone'))
 assert.equal(a.power(recruit),2)
 play(g,0)
 assert.equal(a.power(recruit),3)
 play(g,0)
 assert.equal(a.power(scrap),3)
 assert.equal(a.shown[scrap],3)
 assert.ok(g.attack(a.ownHero,a.enemyHero))
 finish(g)
 assert.equal(a.power(captain),5)
 assert.equal(a.power(recruit),4)
 assert.ok(g.turn())
 assert.equal(a.power(captain),4)
 g.states.silence(recruit)
 assert.equal(a.power(recruit),2)
})
test('last strike grants excess armor after retaliation even when weapon breaks',()=>{
 const g=setup(),a=g.arena,h=a.ownHero
 play(g,1)
 g.gear.change(0,-1)
 const to=a.row(1)[2]
 assert.equal(a.shown[to],2)
 assert.ok(g.attack(h,to))
 finish(g)
 assert.equal(g.states.get(h).armor,3)
 assert.equal(g.gear.slot(0),undefined)
 assert.equal(a.power(h),0)
})
test('kill bonus survives break through next own turn and permits an unarmed attack',()=>{
 const g=setup(),a=g.arena,h=a.ownHero
 play(g,0)
 g.gear.change(0,-1)
 assert.ok(g.attack(h,a.row(1)[2]))
 finish(g)
 assert.equal(a.power(h),1)
 assert.ok(g.turn()&&g.turn())
 assert.ok(g.attack(h,a.enemyHero))
 finish(g)
 assert.ok(g.turn())
 assert.equal(a.power(h),0)
})
test('repair and sabotage on play use opposite slots, no battlecry on summon',()=>{
 const g=setup(),a=g.arena
 play(g,0)
 g.gear.change(0,-1)
 g.gear.equip(1,card(12))
 a.insert(card(18),0)
 assert.equal(g.gear.slot(0).remaining,1)
 for(const n of [18,73]){
  g.hand.add(card(n))
  const b=g.layout(390,844,read(null,'phone'))
  g.motion.place(g.hand.cards,b.hand,b.cards)
  const p=g.field.expanded()[0]
  assert.ok(g.aim(g.hand.cards.at(-1).id,p,false,b))
  assert.ok(g.drop(p,b))
  g.layout(390,844,read(null,"phone"))
  g.play.advance(5000)
  finish(g)
 }
 assert.equal(g.gear.slot(0).remaining,2)
 assert.equal(g.gear.slot(1),undefined)
})
test('duel keeps equipment and hero bonuses with the original seat after both flips',()=>{
 const g=setup(),a=g.arena
 const deck=Array(12).fill(card(3))
 g.startDuel(deck,deck)
 const owner=a.ownHero
 const id=g.hand.cards[0].id
 assert.equal(g.equip(id),false)
 assert.equal(g.hand.mana,1)
 g.hand.setMana(2)
 assert.ok(g.equip(id))
 assert.equal(g.equip(id),false)
 assert.equal(a.power(owner),2)
 assert.ok(g.turn())
 assert.equal(a.power(a.ownHero),0)
 assert.equal(a.enemyHero,owner)
 assert.equal(g.canAttack(owner),false)
 assert.ok(g.turn())
 assert.equal(a.power(a.ownHero),2)
 assert.equal(g.canAttack(owner),true)
})
test('taunt, freeze, shield and poison apply to a hero strike without free hits',()=>{
 const g=setup(),a=g.arena,h=a.ownHero,to=a.row(1)[0]
 play(g,0)
 g.states.grant(to,{taunt:true,divine:true,poison:true})
 assert.equal(g.attack(h,a.enemyHero),false)
 g.states.freeze(h)
 assert.equal(g.attack(h,to),false)
 assert.equal(g.gear.slot(0).remaining,2)
 g.states.grant(h,{freeze:false,armor:0})
 assert.ok(g.attack(h,to))
 finish(g)
 assert.equal(a.shown[h],27)
 assert.equal(a.shown[to],4)
 assert.equal(g.gear.slot(0).remaining,1)
})
test('custom weapon supports combined effects, history, discounts and copying by kind',async()=>{
 const {validCopy,newCopy}=await import('../src/domain/effects/cardCopy.ts')
 const id='VB-ABCDEF01'
 const recipe={version:3,keywords:[],auras:[],effects:[],equipment:[{kind:'kill',amount:3},{kind:'excess',amount:2}]}
 const weapon=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:{template:'weapon',attack:4,durability:1,recipe}}})))
 assert.ok(validCopy({...newCopy(),kind:'weapon'}))
 const g=setup(),a=g.arena
 g.hand.add(weapon,-1)
 assert.ok(play(g,2))
 assert.equal(g.hand.mana,5)
 assert.equal(g.played[0].card.cardId,id)
 assert.ok(g.attack(a.ownHero,a.row(1)[2]))
 finish(g)
 assert.equal(a.power(a.ownHero),3)
 assert.equal(g.states.get(a.ownHero).armor,6)
})
