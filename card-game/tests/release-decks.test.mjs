import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {catalog,duelDeck} from '../src/arena/catalog.ts'
import {Match} from '../src/arena/match.ts'
import {releasePool,starter,validDeck,homes} from '../src/release/decks.ts'
import {factions} from '../src/domain/factions.ts'

const pool=releasePool(discoveryCatalog({}))
test('six distinct starters use registered originals and include all faction cards',()=>{
  const decks=homes.flatMap(home=>factions[home].paths.map(path=>{
    const cards=starter(pool,home,path)
    assert.ok(validDeck(pool,home,cards))
    assert.equal(cards.length,30)
    assert.equal(new Set(cards.map(c=>c.cardId)).size,30)
    assert.ok(cards.every(c=>pool.includes(c)&&[home,'neutral'].includes(c.faction)))
    assert.ok(pool.filter(c=>c.faction===home&&[path,'shared'].includes(c.archetype)).every(c=>cards.includes(c)))
    return cards
  }))
  assert.equal(new Set(decks.map(d=>d.map(c=>c.cardId).join())).size,6)
  assert.equal(pool.length,94)
  assert.equal(new Set(decks.flat()).size,94)
})
test('custom deck rejects outsiders, duplicates, invalid lengths and unrelated creations',()=>{
  const home=homes[0],cards=starter(pool,home,factions[home].paths[0])
  const rest=cards.slice(1)
  const other=pool.find(c=>c.faction===homes[1])
  assert.ok(!validDeck(pool,home,rest))
  assert.ok(!validDeck(pool,home,[...rest,other]))
  assert.ok(!validDeck(pool,home,[...rest,rest[0]]))
  assert.ok(!validDeck(pool,home,[...cards,other]))
  assert.ok(!validDeck(pool,home,[...rest,{...cards[0]}]))
  assert.equal(releasePool([...pool,{...cards[0],cardId:'extra'}]).length,94)
})
test('identical neutral decks keep distinct explicit factions through turns, archive resets them',()=>{
  const archive=catalog(),g=new Match(archive,100,pool)
  const neutral=pool.filter(c=>c.faction==='neutral')
  assert.ok(validDeck(pool,homes[0],neutral))
  g.startDuel(neutral,neutral,[homes[0],homes[1]])
  assert.equal(g.factionFor(true),homes[0])
  assert.ok(g.turn())
  assert.equal(g.factionFor(true),homes[1])
  assert.equal(g.factionFor(false),homes[0])
  assert.equal(g.player.remaining,25)
  assert.equal(g.duel.rival.remaining,26)
  const old=duelDeck(archive)
  g.startDuel(old,old)
  assert.equal(g.factionFor(true),g.factionFor(false))
  assert.equal(g.duel.turn,1)
  assert.ok(g.hand.cards.every(x=>old.includes(x.card)))
})
