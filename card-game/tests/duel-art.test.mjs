import test from 'node:test'
import assert from 'node:assert/strict'
import {duelArt} from '../src/arena/duelArt.ts'
import {bounded} from '../src/arena/loading.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {releaseDecks} from '../src/release/duelDecks.ts'

test('duel art includes both decks and expands only for catalog discovery',()=>{
  const library=discoveryCatalog({})
  const decks=releaseDecks(library)
  const pair=decks.slice(1,3).flatMap(d=>d.cards)
  const art=duelArt(pair,library)
  assert.ok(pair.every(c=>art.has(c.art)))
  assert.ok(art.size<library.length)
  const discovery=duelArt(decks.find(d=>d.id==='memory').cards,library)
  assert.ok(library.every(c=>discovery.has(c.art)))
})

test('nested summons, bonus cards and death tokens are reachable before rendering',()=>{
  const bonus={cardId:'bonus',art:'bonus-art',kind:'creature',abilities:{rattle:{kind:'summon',card:{art:'rattle'}}}}
  const step={if:{},then:[{action:'create',token:{art:'token'}}],else:[{action:'draw',target:'deck',frozenBonus:'bonus'}]}
  const card={art:'spell',recipe:{effects:[{steps:[step]}]}}
  assert.deepEqual(duelArt([card,card],[bonus]),new Set(['spell','token','bonus-art','rattle']))
})

test('startup wait resolves, propagates failures and bounds a stalled request',async()=>{
  assert.equal(await bounded(Promise.resolve(5),100,'timer'),5)
  await assert.rejects(bounded(Promise.reject(Error('asset')),100,'timer'),/asset/)
  await assert.rejects(bounded(new Promise(()=>{}),5,'timer'),/timer/)
})
