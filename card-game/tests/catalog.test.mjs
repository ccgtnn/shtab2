import {test} from 'node:test'
import assert from 'node:assert/strict'
import {definitions,createCard,deckIds} from '../src/domain/catalog.ts'
import {catalog} from '../src/arena/catalog.ts'
import {Hand} from '../src/domain/cards.ts'
import {placementFor} from '../src/arena/appearance.ts'

test('catalog has stable keys, separate tokens and a serializable definition per card',()=>{
  const ids=Object.keys(definitions)
  assert.equal(ids.length,33)
  assert.equal(deckIds.length,30)
  assert.equal(new Set(catalog().map(c=>c.cardId)).size,30)
  for(const id of ids){
    const card=createCard(id)
    assert.equal(card.cardId,id)
    assert.ok(card.name && card.art && Number.isInteger(card.cost) && card.cost>=0)
    assert.equal(deckIds.includes(id),!card.token)
    assert.equal(JSON.parse(JSON.stringify(card)).cardId,id)
    const rattle=card.abilities?.rattle
    if(rattle?.kind==='summon'){
      assert.equal(rattle.card.token,true)
      assert.deepEqual(rattle.card,createCard(rattle.card.cardId))
    }
  }
  assert.throws(()=>createCard('toString'))
})

test('hand instances have independent identities and share a stable design',()=>{
  const copies=catalog().filter(c=>c.cardId==='silence')
  assert.equal(copies.length,4)
  const hand=new Hand()
  copies.forEach(c=>hand.add(c))
  assert.equal(new Set(hand.cards.map(c=>c.id)).size,4)
  assert.equal(new Set(copies).size,4)
  const first=createCard('harvestGolem')
  first.abilities.rattle.card.health=50
  assert.equal(createCard('harvestGolem').abilities.rattle.card.health,1)
  assert.equal(createCard('wanderer').profile.color,'Бирюзовый')
  assert.equal(createCard('judgment').profile.gold,true)
})

test('placement inherits workshop, rarity and individual overrides without changing defaults',()=>{
  const style={unit:{placementSpeed:87,placementPower:80},byRarity:{normal:{},legend:{placement:{placementPower:55}}}}
  const card=createCard('eyra')
  card.profile.placement={placementSpeed:120}
  const individual=placementFor(style,card)
  assert.equal(individual.placementSpeed,120)
  assert.equal(individual.placementPower,55)
  assert.equal(placementFor(style,createCard('eyra')).placementSpeed,87)
  assert.equal(placementFor(style,createCard('wanderer')).placementPower,80)
})
