import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'

const unit={name:'Страж',description:'',kind:'creature',cost:1,art:'06',attack:3,health:5}
const deck=Array(12).fill(unit)

test('simulation prepares opening hands without beginning the turn',()=>{
  const g=new Match(deck)
  g.prepareDuel(deck,deck,()=>0)
  assert.deepEqual(g.duel.players.map(p=>[p.hand.cards.length,p.maximum]),[[3,0],[4,0]])
  assert.deepEqual(g.log,[])
  g.startDuel(deck,deck,()=>0)
  assert.equal(g.hand,g.player.hand)
  assert.deepEqual(g.duel.players.map(p=>[p.hand.cards.length,p.maximum]),[[4,1],[4,0]])
})

test('blocked pass preserves the loan, then control returns before board rotation and burn',()=>{
  const g=new Match(deck),a=g.arena
  g.startDuel(deck,deck)
  const id=a.placeRight(1,unit)
  assert.ok(a.takeControl(id,0,true,true))
  g.states.grant(id,{burn:2})
  g.deckInFlight=()=>true
  assert.equal(g.turn(),false)
  assert.equal(g.duel.turn,1)
  assert.deepEqual(a.row(0),[id])
  g.deckInFlight=()=>false
  const events=[]
  g.onBurn=hits=>events.push([g.duel.turn,g.hand===g.player.hand,a.row(0),hits.map(h=>h.id)])
  assert.ok(g.turn())
  assert.deepEqual(events,[[2,true,[id],[id]]])
  assert.equal(a.shown[id],3)
  assert.equal(g.needsLayout,true)
})

test('lethal fatigue skips the incoming burn',()=>{
  const g=new Match([])
  g.startDuel([],[])
  const a=g.arena,id=a.enemyHero
  a.hurt(id,29)
  g.states.grant(id,{burn:2})
  assert.ok(g.turn())
  assert.equal(g.duel.draw,'fatigue')
  assert.equal(a.closed,true)
  assert.equal(g.states.get(id).burn,2)
})

test('practice refreshes on the second pass and reset clears cross-mode state',()=>{
  const g=new Match(deck),a=g.arena,cleared=[]
  g.onBurn=hits=>cleared.push(hits.length)
  g.clearFlights=()=>cleared.push('flights')
  g.player.powerUsed=true
  assert.ok(g.turn())
  assert.equal(g.player.powerUsed,true)
  assert.ok(g.turn())
  assert.equal(g.player.powerUsed,false)
  assert.equal(g.hand.mana,8)
  g.startDuel(deck,deck)
  g.turn()
  g.entrances.set(99,10)
  g.states.grant(a.ownHero,{burn:3})
  g.trialDeck=deck
  g.reset(2,3,1)
  assert.deepEqual(cleared,[0,'flights',0,'flights'])
  assert.deepEqual([g.duel,g.trialDeck,g.enemyTurn,g.entrances.size],[undefined,undefined,false,0])
  assert.deepEqual([a.row(0).length,a.row(1).length,g.hand.cards.length,g.hand.mana],[2,1,3,6])
  assert.equal(g.states.get(a.ownHero).armor,4)
  assert.deepEqual(g.log,[])
})
