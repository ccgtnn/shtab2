import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {read} from '../src/arena/layout.ts'
import {voidDemo} from '../src/arena/stateDemo.ts'

function setup(){
  const g=new Match(catalog())
  voidDemo(g)
  g.layout(1280,720,read(null))
  return g
}
function add(g,card){
  const id=g.arena.insert(card,g.arena.row(0).length,true)
  g.states.grant(id,card.abilities)
  return id
}
function spell(g,kind){return g.hand.cards.find(c=>c.card.spell===kind).id}

test('Ombrax raises current and maximum HP without changing base HP, then caps remaining HP',()=>{
  for(const hit of [0,1,3,4]){
    const g=setup(),a=g.arena,[spawn,source,other]=a.row(0)
    assert.deepEqual([a.power(spawn),a.baseHP[spawn],a.shown[spawn],a.maxHealth(spawn)],[3,3,5,5])
    assert.equal(a.power(source),9)
    assert.equal(a.power(other),6)
    a.hurt(spawn,hit)
    a.destroy(source)
    assert.equal(a.shown[spawn],Math.min(3,5-hit))
    assert.equal(a.power(spawn),1)
    assert.equal(a.maxHealth(spawn),3)
    a.heal(spawn,9)
    assert.equal(a.shown[spawn],3)
  }
})
test('stacked sources, new spawns and silence preserve external bonuses without repeat healing',()=>{
  const g=setup(),a=g.arena,[spawn,source]=a.row(0)
  const second=add(g,a.card(source)),late=add(g,a.card(spawn))
  assert.deepEqual([a.shown[spawn],a.shown[source],a.shown[second],a.shown[late]],[7,9,9,7])
  a.hurt(spawn,4)
  g.states.silence(spawn)
  assert.equal(a.shown[spawn],3)
  assert.equal(a.heal(spawn,9),4)
  g.states.silence(source)
  assert.equal(a.shown[spawn],5)
  assert.equal(a.power(source),11)
  assert.ok(g.states.get(a.ownHero).barrier)
  g.states.silence(second)
  assert.equal(a.shown[spawn],3)
  assert.ok(!g.states.get(a.ownHero).barrier)
})
test('hero immunity blocks rattle and freeze, survives turn change, keeps independent barrier',()=>{
  const g=setup(),a=g.arena,hero=a.ownHero
  assert.ok(!g.states.freeze(hero))
  assert.ok(g.turn()&&g.turn())
  assert.ok(g.states.get(hero).barrier)
  assert.ok(g.cast(spell(g,'bolt'),a.row(1)[2]))
  g.advance(5000)
  assert.equal(g.states.get(hero).armor,4)
  assert.ok(g.log.some(line=>line.includes('неуязвимость')))
  g.states.grant(hero,{barrier:true})
  a.destroy(a.row(0)[1])
  assert.ok(g.states.get(hero).barrier)
  g.states.endTurn([hero])
  assert.ok(g.states.freeze(hero))
})
test('spell pricing agrees across hand, actual payment, history and loss of the conductor',()=>{
  const g=setup(),a=g.arena,conductor=a.row(0)[2]
  const id=spell(g,'tempest'),card=g.hand.cards.find(c=>c.id===id).card
  assert.equal(g.hand.cost(card),4)
  assert.equal(g.hand.cost(a.card(conductor)),9)
  const second=add(g,a.card(conductor))
  assert.equal(g.hand.cost(card),2)
  assert.equal(g.hand.cost(g.hand.cards.find(c=>c.card.spell==='bolt').card),1)
  a.destroy(second)
  g.hand.setMana(4)
  assert.ok(!g.reason(id)&&g.cast(id))
  assert.equal(g.hand.mana,0)
  g.advance(8000)
  assert.ok(g.log.some(line=>line.includes('−4 маны')))
  assert.equal(card.cost,6)
  g.states.silence(conductor)
  assert.equal(g.hand.cost(card),6)
})
test('silence removes the source before damage and reset clears discounted prices and immunity',()=>{
  const g=setup(),a=g.arena,[spawn,source]=a.row(0)
  assert.ok(g.cast(spell(g,'silence'),source))
  g.advance(3000)
  assert.equal(a.shown[spawn],3)
  assert.ok(!g.states.get(a.ownHero).barrier)
  g.reset()
  assert.equal(g.hand.cost(g.deck.find(c=>c.spell==='bolt')),3)
  assert.ok(!g.states.get(a.ownHero).barrier)
})

test('simultaneous wave hits use boosted HP before the source disappears regardless of slot order',()=>{
  for(const reverse of [false,true]){
    const g=setup(),a=g.arena
    const [small,source]=a.row(0)
    const pivot=a.row(1)[0]
    const list=[a.card(small),a.card(source)]
    if(reverse)list.reverse()
    const ids=list.map(card=>{
      const id=a.spawnAfter(pivot,card)
      g.states.grant(id,card.abilities)
      return id
    })
    const boss=ids.find(id=>a.card(id).legend),unit=ids.find(id=>id!==boss)
    a.hurt(boss,5)
    g.layout(390,844,read(null,"phone"))
    assert.equal(a.shown[unit],5)
    assert.ok(g.states.get(a.enemyHero).barrier)
    assert.ok(g.cast(spell(g,'tempest')))
    g.advance(6000)
    assert.equal(a.shown[boss],0)
    assert.equal(a.shown[unit],3)
    assert.ok(!g.states.get(a.enemyHero).barrier)
  }
})
test('silencing a conductor updates the remaining hand without a second payment',()=>{
  const g=setup(),a=g.arena
  const storm=spell(g,'tempest')
  g.hand.setMana(5)
  assert.equal(g.hand.spell(storm),'tempest')
  assert.ok(g.cast(spell(g,'silence'),a.row(0)[2]))
  g.advance(2500)
  assert.equal(g.hand.mana,4)
  assert.equal(g.hand.spell(storm),undefined)
  assert.equal(g.reason(storm),'Недостаточно маны')
  assert.ok(!g.cast(storm))
  assert.equal(g.hand.mana,4)
})

test('silence removes growth independently of a void aura',()=>{
  const g=setup(),a=g.arena,[spawn,source]=a.row(0)
  g.states.grant(spawn,{growth:3})
  assert.deepEqual([a.shown[spawn],a.maxHealth(spawn)],[8,8])
  g.states.silence(spawn)
  assert.deepEqual([a.shown[spawn],a.maxHealth(spawn)],[5,5])
  a.destroy(source)
  assert.deepEqual([a.shown[spawn],a.maxHealth(spawn)],[3,3])
})
