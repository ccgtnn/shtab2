import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'

const draw={action:'draw',target:'deck',amount:1}
const restore={action:'restoreShield',target:'shieldedUnit'}
const boost={action:'attack',target:'self',amount:1,duration:'board'}
const shield=(step,opts={})=>({when:'shieldLost',steps:[step],...opts})
const recipe=(...effects)=>({version:3,keywords:[],auras:[],effects})
function card(...effects){
  const id='VB-12345678',edit=structuredClone(prototypeFor(cards[14]))
  edit.recipe=recipe(...effects)
  const c=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:edit}})))
  assert.deepEqual(c?.recipe,edit.recipe)
  return c
}
function match(){
  const g=new Match([]),deck=Array(20).fill(card())
  g.startDuel(deck,deck)
  return g
}
function absorb(g,id,n=1){
  g.states.absorb(id,g.states.damage(id,n,g.arena.shown[id]))
}

test('Shield restoration is restricted to shield loss in version 3',()=>{
  assert.ok(validRecipe(recipe(shield(restore,{shieldOwner:'other'}))))
  for(const e of [shield(restore,{shieldOwner:'enemy'}),shield({...restore,amount:1}),
    {when:'enter',steps:[restore]},{when:'turnEnd',steps:[draw],shieldOwner:'self'}]){
    assert.equal(validRecipe(recipe(e)),false)
  }
  assert.equal(validRecipe({version:2,keywords:[],effects:[shield(draw)]}),false)
})

test('Paladin, chaplain and Solarius distinguish self, any and other without consuming unrelated limits',()=>{
  const g=match(),a=g.arena,s=g.states
  const add=e=>a.insert(card(e),0,true)
  const paladin=add(shield(boost,{shieldOwner:'self'}))
  const chaplain=add(shield(draw,{perTurn:1}))
  const solarius=add(shield(restore,{shieldOwner:'other',perTurn:1}))
  const hand=g.hand,n=hand.cards.length
  for(const id of [paladin,solarius,a.ownHero])s.grant(id,{divine:true})
  absorb(g,a.ownHero)
  absorb(g,paladin,0)
  s.grant(paladin,{barrier:true})
  absorb(g,paladin)
  s.grant(paladin,{barrier:false})
  assert.equal(hand.cards.length,n)
  absorb(g,solarius)
  assert.equal(s.get(solarius).divine,false)
  assert.equal(hand.cards.length,n+1)
  assert.equal(s.get(paladin).attackBonus,undefined)
  absorb(g,paladin)
  assert.equal(s.get(paladin).divine,true)
  absorb(g,paladin)
  assert.equal(s.get(paladin).divine,false)
  assert.equal(s.get(paladin).attackBonus,2)
  assert.equal(hand.cards.length,n+1)
  assert.ok(g.turn())
  s.grant(paladin,{divine:true})
  absorb(g,paladin)
  assert.equal(s.get(paladin).divine,true)
  assert.equal(hand.cards.length,n+2)
  s.silence(chaplain)
  s.silence(solarius)
  assert.ok(g.turn())
  absorb(g,paladin)
  assert.equal(s.get(paladin).divine,false)
  assert.equal(hand.cards.length,n+3) // Includes the ordinary turn draw.
})

test('Only the creature that hit the hero draws, after contact and only on HP loss',()=>{
  for(const blocked of [false,true]){
    const g=match(),a=g.arena
    const c=card({when:'hitHero',steps:[draw]})
    a.insert(c,0,true)
    const id=a.insert(c,0,true)
    assert.ok(g.turn()&&g.turn())
    g.layout(390,844,read(null,'phone'))
    if(blocked)g.states.grant(a.enemyHero,{divine:true})
    const n=g.hand.cards.length
    assert.ok(g.attack(id,a.enemyHero))
    assert.equal(g.hand.cards.length,n)
    g.advance(5000)
    assert.equal(g.hand.cards.length,n+Number(!blocked))
  }
})

test('Spell cast draws for the owner and silence stops further draws',()=>{
  const g=match(),n=g.hand.cards.length
  const id=g.arena.insert(card({when:'spellCast',steps:[draw]}),0,true)
  g.plays.record(g,{kind:'spell',school:'none'})
  assert.equal(g.hand.cards.length,n+1)
  g.states.silence(id)
  g.plays.record(g,{kind:'spell',school:'none'})
  assert.equal(g.hand.cards.length,n+1)
})
