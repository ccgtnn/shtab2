import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {powerDemo} from '../src/arena/stateDemo.ts'
import {read} from '../src/arena/layout.ts'
import {spellText} from '../src/arena/spells.ts'

function setup(){
  const m=new Match(catalog())
  powerDemo(m)
  m.layout(390,844,read(null,'phone'))
  return m
}
for(const [kind,base] of Object.entries({fireball:4,meteor:6,bolt:3,spark:1,judgment:5,tempest:2,chain:2,silence:1})){
  test('spell power applies exactly once per target: '+kind,()=>{
    const m=setup(),a=m.arena
    assert.equal(m.spellPower,2)
    const {id,card}=m.hand.cards.find(x=>x.card.spell===kind)
    const to=kind==='tempest'?-1:kind==='silence'||kind==='meteor'?a.row(1)[0]:a.enemyHero
    assert.ok(m.cast(id,to))
    assert.equal(m.hand.mana,6-card.cost)
    const hits=[]
    m.advance(5000,(hit,contact)=>{if(contact)hits.push(hit.pulse.damage)})
    const count=kind==='chain'?5:kind==='tempest'?7:1
    assert.deepEqual(hits,Array(count).fill(base+2))
    assert.match(spellText(kind,2),new RegExp('\\b'+(base+2)+'\\b'))
    assert.equal(card.description,spellText(kind,0))
  })
}
test('only allied live sources count; freeze does not suppress the passive',()=>{
  const m=setup(),a=m.arena
  const [x,y]=a.row(0)
  m.states.grant(a.row(1)[0],{spellPower:7})
  m.states.grant(x,{freeze:true})
  assert.equal(m.spellPower,2)
  m.states.silence(x)
  assert.equal(m.spellPower,1)
  a.shown[y]=0
  assert.equal(m.spellPower,0)
  m.reset()
  assert.equal(m.spellPower,0)
})
test('a new source changes spell previews immediately without granting an attack',()=>{
  const m=setup()
  const b=m.layout(390,844,read(null,'phone'))
  m.motion.place(m.hand.cards,b.hand,b.cards)
  const card=m.hand.cards.find(c=>c.card.abilities?.spellPower)
  const p=m.field.expanded()[0]
  assert.ok(m.aim(card.id,p,true,b)&&m.drop(p,b))
  assert.equal(m.spellPower,3)
  assert.equal(m.readiness(m.play.arriving),'tired')
})
test('silence removes the source for subsequent casts without changing other stats',()=>{
  const m=setup(),a=m.arena
  const id=a.row(0)[1], power=a.power(id)
  const shock=m.hand.cards.find(c=>c.card.spell==='silence')
  assert.ok(m.cast(shock.id,id))
  m.advance(5000)
  assert.equal(m.spellPower,1)
  assert.equal(a.power(id),power)
  const spark=m.hand.cards.find(c=>c.card.spell==='spark')
  assert.ok(m.cast(spark.id,a.enemyHero))
  m.advance(5000)
  assert.equal(a.shown[a.enemyHero],22)
})
for(const count of [1,2])test('Shock silences its own source before damage, sources '+count,()=>{
  const m=setup(),a=m.arena,[one,two]=a.row(0)
  if(count===1)m.states.silence(two)
  const before=a.shown[one]
  const shock=m.hand.cards.find(c=>c.card.spell==='silence')
  assert.equal(m.spellBonus('silence',one),count-1)
  assert.equal(m.spellBonus('silence',a.row(1)[0]),count)
  assert.ok(m.cast(shock.id,one))
  assert.equal(m.spellPower,count)
  m.advance(5000)
  assert.equal(before-a.shown[one],count)
  assert.equal(m.spellPower,count-1)
})
