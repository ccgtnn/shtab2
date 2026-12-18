import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {cards} from '../src/release/prototypes.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {archetypes,factionNames,rarities} from '../src/domain/factions.ts'
import {secretStep} from '../src/arena/secrets.ts'

test('V0.8.39 · nine fields from the 18 Dec 2026 Notion export and playable identities',()=>{
  const rows=cards.slice().sort((a,b)=>a.id.localeCompare(b.id))
  const fields=rows.map(c=>[c.id,c.name,c.faction,c.archetype,c.type,c.rarity,c.cost,c.stats||null,c.text])
  // Refresh only after comparing with a new source export, never from local cards alone.
  assert.equal(createHash('sha256').update(JSON.stringify(fields)).digest('hex'),
    '3ca46355a23c0d284c14b3f87affb519f1ac25782d2e44ea20d62561f1e823f6')
  assert.equal(new Set(rows.map(c=>c.id)).size,94)
  for(const c of rows){
    const x=editedCard('VB-B2000'+c.id.slice(-3),originals)
    const kind=secretStep(x)?'Секрет':{weapon:'Оружие',spell:'Заклинание',creature:'Существо'}[x.kind]
    const stats=x.kind==='spell'?null:x.attack+'/'+(x.health??x.durability)
    const neutral=x.faction==='neutral'
    if(neutral)assert.equal(x.archetype,'shared')
    assert.deepEqual([x.releaseId,x.name,neutral?'Нейтральные':factionNames[x.faction],
      neutral?'Нейтральные':archetypes[x.archetype],kind,rarities[x.rarity],x.cost,stats],
      [c.id,c.name,c.faction,c.archetype,c.type,c.rarity,c.cost,c.stats],c.id)
    assert.ok(x.recipe,c.id)
  }
})
