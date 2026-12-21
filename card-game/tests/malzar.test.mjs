import test from 'node:test'
import assert from 'node:assert/strict'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {impact} from '../src/animation/summon.ts'
import {riftFrame} from '../src/animation/malzar.ts'

const card=editedCard('VB-B2000176',originals)
test('only the original Malzar with automatic visual opens a rift',()=>{
  assert.match(card.name,/Мал'Зар/)
  assert.ok(riftFrame(card,.4))
  const sample=visual=>riftFrame({...card,profile:{summon:{sound:'off',visual}}},.4)
  assert.ok(sample(undefined))
  for(const v of ['off','A','B','C','D','E','F','M'])assert.equal(sample(v),undefined)
  assert.equal(riftFrame({...card,cardId:'copy'},.4),undefined)
})
test('rift contracts at impact, leaves no residue or state after a seek',()=>{
  const at=t=>riftFrame(card,t)
  const peak=at(.48)
  assert.equal(peak.reach,1)
  assert.equal(at(impact.A).shock,1)
  assert.ok(at(.85).reach<.2)
  for(const t of [-1,0,1,1.2])assert.equal(at(t),undefined)
  assert.deepEqual(at(.48),peak)
})
