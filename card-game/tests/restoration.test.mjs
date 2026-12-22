import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {restorationFrame} from '../src/animation/restoration.ts'

test('a single pulse restores several characters, caps HP and never locks commands',()=>{
  const m=new Match(catalog()),a=m.arena
  const [one,two,full]=a.row(0)
  for(const id of [one,two])a.hp[id]=a.shown[id]=a.maxHealth(id)-2
  a.hurtHero(a.ownHero,3)
  for(const id of [one,two,full,a.ownHero])a.heal(id,1)
  a.heal(one,5)
  assert.deepEqual([...m.restorations].map(([id,e])=>[id,e.amount]),[[one,2],[two,1],[a.ownHero,1]])
  assert.equal(m.resolving,false)
  m.advance(200)
  a.heal(two,1)
  assert.deepEqual(m.restorations.get(two),{age:0,amount:1})
  m.advance(950)
  assert.equal(m.restorations.size,0)
  a.healHero(a.ownHero,1)
  assert.equal(m.restorations.size,1)
  m.reset()
  assert.equal(m.restorations.size,0)
})

test('restoration gathers at the rim, rises and fades on battle time',()=>{
  assert.equal(restorationFrame(-1),undefined)
  const early=restorationFrame(70),peak=restorationFrame(300),late=restorationFrame(930)
  assert.ok(early.radius>peak.radius)
  assert.ok(peak.light>late.light)
  assert.ok(peak.y>late.y)
  assert.equal(restorationFrame(950),undefined)
})

test('power and lifesteal already own their arrival, full HP has no pulse',()=>{
  const m=new Match(catalog()),a=m.arena,id=a.ownHero
  a.hp[id]=a.shown[id]=a.maxHealth(id)-2
  assert.equal(a.heal(id,1,'power'),1)
  assert.equal(a.healHero(id,1,'drain'),1)
  assert.equal(a.heal(id,1),0)
  assert.equal(m.restorations.size,0)
})
