import {trialTarget} from '../src/arena/catalog.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {supported} from '../src/domain/effects/runtime.ts'
import {cardText} from '../src/arena/inspect.ts'
import {cryTargets} from '../src/arena/battlecry.ts'

function card(n,step){
 const e=structuredClone(prototypeFor(cards[n-1])),id='VB-12345678'
 if(step)e.recipe.effects[0].steps=[step]
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
function game(c,own=2,foe=4){
 const g=new Match([c])
 g.reset(own,1,foe)
 g.hand.setMana(10)
 return g
}
function enter(g){
 const layout=()=>g.layout(390,844,read(null,'phone'))
 const b=layout(),p=g.field.expanded()[0]
 g.motion.place(g.hand.cards,b.hand,b.cards)
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 layout()
 g.play.advance(5000)
 g.advance(1)
}
const random={action:'destroy',target:'randomUnit'}
const all={action:'destroy',target:'allOthers'}
test('020 · wounded enemy and attack threshold are checked together and again at selection',()=>{
 const c=card(20),g=game(c),a=g.arena
 const [first,large,,four]=a.row(1)
 for(const id of [first,large,four,a.row(0)[0]])a.hurt(id,1)
 assert.deepEqual(cryTargets(g,c),[first,four])
 enter(g)
 a.heal(first,1)
 assert.ok(!g.chooseCry(first)&&!g.chooseCry(large)&&!g.chooseCry(a.ownHero))
 assert.ok(g.chooseCry(four))
 assert.equal(a.shown[four],0)
 assert.equal(g.hand.mana,5)
 assert.match(cardText(c),/раненое вражеское существо с атакой 4 или меньше/)
})
test('063 · direct spell respects ward, barrier and concealment, bypasses armor and divine shield',()=>{
 const g=game(card(63)),a=g.arena
 const [id,big,hidden]=a.row(1)
 g.states.grant(hidden,{cloak:true})
 for(const to of [a.ownHero,a.enemyHero,hidden,big,-1])assert.ok(!g.cast(1,to))
 for(const key of ['ward','barrier']){
  g.states.grant(id,{[key]:true})
  assert.ok(!g.cast(1,id))
  g.states.grant(id,{[key]:false})
 }
 assert.equal(g.hand.mana,10)
 g.states.grant(id,{armor:10,divine:true,rebirth:true})
 assert.ok(g.cast(1,id))
 assert.equal(g.hand.mana,7)
 assert.equal(a.shown[id],0)
 assert.ok(g.locked)
 g.advance(499)
 assert.equal(g.graveyard.length,0)
 g.advance(3000)
 assert.equal(g.graveyard.length,1)
 assert.equal(a.shown[id],1)
})
test('086 · can choose an ally, ward only blocks spells, empty pool lets the creature enter',()=>{
 const c=card(86),g=game(c,3,0),a=g.arena
 const id=a.row(0)[2]
 g.states.grant(id,{ward:true})
 enter(g)
 assert.ok(g.chooseCry(id))
 assert.equal(a.shown[id],0)
 const h=game(c,0,0)
 enter(h)
 assert.ok(!h.choosing&&!h.cries.death)
 assert.equal(h.arena.row(0).length,1)
})
test('089 · random selection uses current health, both rows and exactly one roll',()=>{
 for(const roll of [0,.99]){
  const c=card(89),g=game(c,1,3),a=g.arena
  const ally=a.row(0)[0],enemy=a.row(1)[2]
  a.hurt(ally,1)
  g.states.grant(enemy,{cloak:true,ward:true})
  let calls=0
  g.random=()=>{calls++;return roll}
  enter(g)
  assert.equal(calls,1)
  assert.equal(a.shown[roll?enemy:ally],0)
  assert.match(cardText(c),/случайное существо с запасом здоровья 3 или меньше/)
 }
})
test('automatic spell with no valid target spends neither mana nor randomness',()=>{
 const g=game(card(6,random),0,1)
 g.states.grant(g.arena.row(1)[0],{barrier:true})
 g.random=()=>assert.fail('preview consumed randomness')
 assert.ok(!g.cast(1))
 assert.equal(g.hand.mana,10)
 assert.equal(g.hand.cards.length,1)
})
test('mass destruction snapshots both sides, respects barrier and resolves rattles once',()=>{
 const g=game(card(6,all),2,2),a=g.arena
 const [protectedId,id]=a.row(0)
 g.states.grant(protectedId,{barrier:true})
 g.states.grant(id,{rattle:2})
 const sounds=[]
 g.cries.onDestroy=id=>sounds.push(id)
 assert.ok(g.cast(1))
 assert.equal(sounds.length,3)
 assert.deepEqual(a.row(0),[protectedId])
 assert.deepEqual(a.row(1),[])
 g.advance(4000)
 assert.equal(g.graveyard.length,3)
 assert.equal(a.shown[a.enemyHero],22)
})
test('automatic battlecry excludes its own source and filters before selection',()=>{
 const c=card(4,{...all,filter:{side:'ally',health:'any'}}),g=game(c,2,2)
 enter(g)
 assert.equal(g.arena.row(0).length,1)
 assert.equal(g.arena.card(g.arena.row(0)[0]).name,c.name)
 assert.equal(g.arena.row(1).length,2)
})
test('destroy rejects heroes, counts, malformed filters, wrong events and non-final steps',()=>{
 const c=card(4),r=structuredClone(c.recipe)
 for(const patch of [{target:'chosenCharacter'},{amount:1},{filter:{side:'either',health:'bad'}}]){
  r.effects[0].steps=[{...random,...patch}]
  assert.ok(!validRecipe(r))
 }
 r.effects[0].steps=[random,{action:'armor',target:'ownHero',amount:1}]
 assert.ok(!supported(c,r))
 r.effects[0]={when:'death',steps:[random]}
 assert.ok(!validRecipe(r))
})

test('spell destruction is logged as a spell and never triggers damage reactions',()=>{
 const g=game(card(63)),a=g.arena
 const [id]=a.row(1)
 g.states.grant(id,{divine:true,armor:5})
 assert.ok(g.cast(1,id))
 assert.ok(!g.log.some(x=>x.includes('Боевой клич')))
 assert.ok(g.log.some(x=>x.includes('уничтожение')))
 assert.equal(g.states.get(id).armor,5)
 assert.ok(g.states.get(id).divine)
})
test('trial setup wounds an enemy within the author-defined attack limit',()=>{
 const c=card(20),g=game(c)
 const id=trialTarget(g,c.recipe.effects[0].steps[0].filter)
 g.arena.hurt(id,1)
 assert.deepEqual(cryTargets(g,c),[id])
})
