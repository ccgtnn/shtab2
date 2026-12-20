import test from 'node:test'
import assert from 'node:assert/strict'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {tickBurn} from '../src/arena/burning.ts'
import {cardText} from '../src/arena/inspect.ts'

function setup(n,side=0,edit=()=>{}){
 const e=structuredClone(prototypeFor(cards[n-1]))
 edit(e.recipe)
 const key='VB-12345678'
 const c=editedCard(key,readEdits(JSON.stringify({version:2,cards:{[key]:e}})))
 const g=new Match([]),a=g.arena
 g.reset(2,0,2)
 const id=a.spawnAfter(a.row(side)[0],c)
 g.states.grant(id,c.abilities)
 return {g,a,c,id}
}
test('036 · entry includes enemy hero, respects barriers, doubles tick without extra decay',()=>{
 const {g,a,c,id}=setup(36)
 const [blocked,other]=a.row(1)
 g.states.grant(blocked,{barrier:true})
 g.cries.landing=id
 g.cries.land(g)
 assert.deepEqual([a.ownHero,a.enemyHero,blocked,other].map(i=>g.states.get(i).burn??0),[0,2,0,2])
 const hp=a.shown[a.enemyHero]
 tickBurn(g,1)
 assert.equal(a.shown[a.enemyHero],hp-4)
 assert.equal(g.states.get(a.enemyHero).burn,1)
 a.destroy(id)
 tickBurn(g,1)
 assert.equal(a.shown[a.enemyHero],hp-5)
 assert.match(cardText(c),/×2/)
})
test('multipliers distinguish application from damage and stack by recipient',()=>{
 const {g,a,id}=setup(36,0,r=>r.auras.push({kind:'multiply',effect:'burn',side:'enemy',factor:3}))
 g.cries.landing=id
 g.cries.land(g)
 assert.equal(g.states.get(a.enemyHero).burn,6)
 g.states.grant(a.ownHero,{burn:1,armor:0})
 const hp=a.shown[a.ownHero]
 tickBurn(g,0)
 assert.equal(a.shown[a.ownHero],hp-2)
})
for(const mode of ['hero','dead','none','full','unit'])test('035 · '+mode,()=>{
 const {g,a,id,c}=setup(35)
 const target=a.row(1)[0]
 if(mode!=='none')g.states.grant(mode==='hero'?a.enemyHero:target,{burn:1})
 if(mode==='full')for(let i=0;i<10;i++)g.hand.add(c)
 const rows=[a.row(0),a.row(1)]
 a.destroy(id)
 if(mode==='dead')a.destroy(target)
 const q=new Aftermath(g,rows)
 q.advance(g,2000)
 assert.equal(g.hand.cards.length,mode==='full'?10:['hero','unit'].includes(mode)?1:0)
 if(g.hand.cards.length)assert.equal(g.hand.cards[0].card,c)
 assert.match(cardText(c),/горящ/)
})
test('death condition is relative to owner and guards multiple actions',()=>{
 const {g,a,id}=setup(35,1,r=>{
  r.effects[0].steps=[1,2].map(amount=>({action:'armor',target:'ownHero',amount}))
 })
 g.states.grant(a.ownHero,{burn:1,armor:0})
 const rows=[a.row(0),a.row(1)]
 a.destroy(id)
 new Aftermath(g,rows).advance(g,2000)
 assert.equal(g.states.get(a.enemyHero).armor,3)
})
test('reject invalid multipliers and condition outside death',()=>{
 const r=structuredClone(prototypeFor(cards[35]).recipe)
 r.auras[0].factor=0
 assert.ok(!validRecipe(r))
 r.auras[0].factor=2
 r.effects[0].requires={side:'enemy',health:'any'}
 assert.ok(!validRecipe(r))
})

test('duel · inactive owner receives the original card, no draw or temporary stats',()=>{
 const {c}=setup(35)
 const g=new Match([]),a=g.arena
 const deck=Array(25).fill(c)
 g.startDuel(deck,deck)
 const id=a.insert(c,0)
 g.states.grant(id,{...c.abilities,growth:4})
 assert.ok(g.turn())
 const hand=g.duel.rival.hand
 const before=hand.cards.length
 g.states.grant(a.ownHero,{burn:2})
 const rows=[a.row(0),a.row(1)]
 a.destroy(id)
 new Aftermath(g,rows).advance(g,2000)
 assert.equal(hand.cards.length,before+1)
 assert.equal(hand.cards.at(-1).card.health,3)
})

test('stacked multipliers cease on silence',()=>{
 const {g,a,id,c}=setup(36)
 const second=a.insert(c,0)
 g.states.grant(second,c.abilities)
 g.states.grant(a.enemyHero,{burn:3})
 const hp=a.shown[a.enemyHero]
 tickBurn(g,1)
 assert.equal(a.shown[a.enemyHero],hp-12)
 g.states.silence(id)
 tickBurn(g,1)
 assert.equal(a.shown[a.enemyHero],hp-16)
})

test('rebirth loses copied stats before health is recalculated',()=>{
 const {a,g,id}=setup(83,0,r=>r.keywords.push('rebirth'))
 g.states.grant(id,{copiedHealth:8,copiedAttack:6})
 const rows=[a.row(0),a.row(1)]
 a.destroy(id)
 new Aftermath(g,rows).advance(g,2500)
 assert.deepEqual([a.shown[id],a.maxHealth(id),a.power(id)],[1,3,0])
})

test('one burn cue per group includes the last stack, shield and armor losses',()=>{
 const g=new Match([]),a=g.arena
 g.reset(2,0,2)
 const [first,second]=a.row(1)
 const hero=a.enemyHero,events=[]
 g.onBurn=hits=>events.push(hits)
 g.states.grant(first,{burn:1,divine:true})
 g.states.grant(second,{burn:1,armor:0})
 g.states.grant(hero,{burn:3,armor:2})
 g.states.grant(a.ownHero,{burn:4})
 tickBurn(g,1)
 assert.equal(events.length,1)
 assert.deepEqual(events[0].map(({id,burn,loss})=>[id,burn,loss.armor,loss.hp,loss.block]),[
  [hero,3,2,1,undefined],[first,1,0,0,'divine'],[second,1,0,1,undefined]
 ])
 assert.equal(g.states.get(second).burn,0)
 assert.equal(g.states.get(a.ownHero).burn,4)
 tickBurn(g,1)
 assert.deepEqual(events[1].map(x=>x.id),[hero])
 g.reset(2,0,2)
 assert.deepEqual(events.at(-1),[])
})

test('burn cues report amplified damage even when the creature dies',()=>{
 const {g,a}=setup(36)
 const target=a.row(1)[0],hp=a.shown[target]
 g.states.grant(target,{burn:hp,armor:0})
 let batch
 g.onBurn=hits=>batch=hits
 tickBurn(g,1)
 assert.equal(a.shown[target],0)
 assert.equal(batch[0].id,target)
 assert.equal(batch[0].loss.hp,hp*2)
})
