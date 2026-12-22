import test from 'node:test'
import assert from 'node:assert/strict'
import {factions} from '../src/domain/factions.ts'
import {heroPower} from '../src/arena/heroPower.ts'
import {powerTile} from '../src/scene/heroIcons.ts'

test('each playable power has its own square in the two-row battle atlas',()=>{
  const tiles=Object.keys(factions).map(heroPower).filter(Boolean).map(p=>powerTile(p.kind))
  assert.deepEqual(tiles.sort((a,b)=>a-b),[0,1,2,3,4,5,6,7])
  assert.equal(powerTile('armor'),0)
  assert.equal(powerTile('lifeDraw'),4)
  assert.equal(powerTile('equip'),5)
})
