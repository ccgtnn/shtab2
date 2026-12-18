import {read} from '../src/arena/layout.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {duelDeck,catalog} from '../src/arena/catalog.ts'
import {Match} from '../src/arena/match.ts'
import {releaseDecks,shuffleSource} from '../src/release/duelDecks.ts'
import {deckFaction} from '../src/domain/effects/factionFilter.ts'

const library=discoveryCatalog({})
const sets=releaseDecks(library)
test('six faction presets cover the release, use original render objects and respect copy limits',()=>{
  assert.equal(sets.length,6)
  assert.equal(new Set(sets.flatMap(d=>d.cards)).size,94)
  for(const d of sets){
    assert.equal(d.cards.length,30)
    assert.equal(deckFaction(d.cards),d.faction)
    for(const c of d.cards){
      assert.ok(library.includes(c)&&!c.token)
      assert.ok(c.faction===d.faction||c.faction==='neutral')
      assert.ok(d.cards.filter(x=>x===c).length<=(c.rarity==='legendary'?1:2))
    }
  }
})
test('local edits keep slots by stable ID, missing cards disable only affected decks',()=>{
  const first=sets[0].cards[0],changed={...first,name:'Изменение',cost:8}
  const edited=releaseDecks(library.map(c=>c===first?changed:c))
  assert.equal(edited[0].cards[0],changed)
  const missing=releaseDecks(library.filter(c=>c!==first))
  assert.ok(missing[0].cards.length<30)
  assert.equal(missing[1].cards.length,30)
})
test('deal code repeats both piles without replacing the effect RNG or consuming sources',()=>{
  const g=new Match(catalog(),100,library)
  const effect=g.random
  function deal(code){
    g.startDuel(sets[0].cards,sets[2].cards,shuffleSource(code))
    assert.equal(g.random,effect)
    return g.duel.players.map(p=>[p.faction,p.hand.cards.map(x=>x.card.cardId),p.deckSnapshot().map(c=>c.cardId)])
  }
  const a=deal('123')
  assert.notDeepEqual(a,deal('124'))
  assert.deepEqual(a,deal('123'))
  assert.equal(shuffleSource(''),undefined)
  assert.equal(sets[0].cards.length,30)
})
test('all preset pairs including mirrors and classic complete a duel through fatigue',()=>{
  const g=new Match(catalog(),100,library)
  for(const left of [...sets.map(d=>d.cards),duelDeck(g.deck)])for(const right of sets){
    g.startDuel(left,right.cards,shuffleSource('8'))
    assert.notEqual(g.duel.active.hand,g.duel.rival.hand)
    assert.equal(g.factionFor(false),right.faction)
    for(let i=0;i<90&&!g.arena.closed;i++)assert.ok(g.turn())
    assert.ok(g.arena.closed)
  }
})
test('deal 8 · mammoths vs ice · real mana, armor and shielded damage after handoff',()=>{
  const g=new Match(catalog(),100,library)
  const deck=id=>sets.find(d=>d.id===id).cards
  g.startDuel(deck('mammoths'),deck('ice'),shuffleSource('8'))
  const hero=g.arena.ownHero
  const slot=id=>g.hand.cards.find(x=>x.card.releaseId===id).id
  assert.ok(g.cast(slot('VB2-009')))
  assert.equal(g.hand.mana,0)
  assert.equal(g.states.get(hero).armor,4)
  assert.ok(g.turn())
  assert.equal(g.hand.mana,1)
  assert.equal(g.cast(slot('VB2-022'),hero),false)
  assert.ok(g.turn()&&g.turn())
  assert.equal(g.arena.enemyHero,hero)
  g.layout(390,844,read(null,'phone'))
  assert.ok(g.cast(slot('VB2-022'),hero))
  for(let i=0;i<10;i++)g.advance(800)
  assert.equal(g.states.get(hero).armor,2)
  assert.equal(g.arena.shown[hero],30)
})
