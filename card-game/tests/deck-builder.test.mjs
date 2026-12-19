import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {releaseDecks} from '../src/release/duelDecks.ts'
import {checkDeck,parseDecks} from '../src/domain/deckBuilder.ts'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
const pool=discoveryCatalog({})
const presets=releaseDecks(pool)
const draft=d=>({id:'custom-1',name:d.name,faction:d.faction,ids:d.cards.map(c=>c.cardId)})
const base=draft(presets[0])
test('all release decks round trip by ID, retaining order and library references',()=>{
  for(const d of presets){
    const [saved]=parseDecks(JSON.stringify([draft(d)]))
    const result=checkDeck(saved,pool)
    assert.ok(result.ready)
    assert.ok(result.cards.every((c,i)=>c===d.cards[i]))
    assert.equal(result.curve.reduce((a,b)=>a+b,0),30)
  }
})
test('reject third copies, duplicate legends, foreign cards, missing IDs and tokens',()=>{
  const regular=pool.find(c=>c.faction==='neutral'&&c.rarity!=='legendary')
  const legend=pool.find(c=>c.faction==='neutral'&&c.rarity==='legendary')
  const check=(ids,lib=pool)=>checkDeck({...base,ids},lib)
  assert.equal(check([regular.cardId,regular.cardId]).error,'')
  for(const ids of [Array(3).fill(regular.cardId),Array(2).fill(legend.cardId),['missing'],[pool.find(c=>c.faction==='college').cardId]]){
    assert.ok(check(ids).error)
  }
  assert.ok(check([regular.cardId],[{...regular,token:true}]).error)
  assert.ok(check([...base.ids,'x']).error)
  assert.equal(check(base.ids.slice(1)).ready,false)
  assert.equal(check(base.ids,pool.filter(c=>c.cardId!==base.ids[0])).ready,false)
})
test('invalid imports cannot silently replace saved decks',()=>{
  for(const data of [null,[base,base],[{...base,faction:'neutral'}],[{...base,ids:[1]}],[{...base,name:' '}],[{...base,ids:Array(31).fill('x')}]]){
    assert.throws(()=>parseDecks(JSON.stringify(data)))
  }
})
test('neutral-only decks retain their chosen faction across handoffs',()=>{
  const cards=pool.filter(c=>c.faction==='neutral').slice(0,30)
  assert.ok(checkDeck({...base,ids:cards.map(c=>c.cardId)},pool).ready)
  const g=new Match(catalog())
  g.startDuel(cards,cards,()=>.4,['legions','college'])
  assert.equal(g.duel.active.faction,'legions')
  g.turn()
  assert.equal(g.duel.active.faction,'college')
})
