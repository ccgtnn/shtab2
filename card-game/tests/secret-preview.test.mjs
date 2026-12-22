import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {secretStep} from '../src/arena/secrets.ts'
import {markers} from '../src/heroes/markers.ts'
import {appearance} from '../src/arena/appearance.ts'
import {secretIndex,heroScale} from '../src/arena/secretTarget.ts'

test('battle defaults use steel and larger spheres while workshop settings take priority',()=>{
  const {hero}=appearance(()=>null)
  assert.equal(hero.variant,'B')
  assert.equal(hero.secretSize,150)
  const saved=appearance(k=>k.endsWith('heroes.phone')?'{"variant":"C","secretSize":118}':null)
  assert.equal(saved.hero.variant,'C')
  assert.equal(saved.hero.secretSize,118)
})

test('secret hit areas follow scaled workshop slots, skipping quest and adjacent orbs',()=>{
  for(const r of [32,39,54,77])for(const quest of [true,false]){
    const slots=markers({...appearance(()=>null).hero,quest,questSize:146,secrets:quest?4:5,armor:3,attack:2})
    assert.equal(slots.length,5)
    const target={x:195,y:680,r,slots}
    const k=heroScale(r)
    for(const [i,m] of slots.entries()){
      const index=secretIndex(target,195+k*m.x,680+k*m.y,8)
      assert.equal(index,m.kind==='quest'?undefined:i-Number(quest))
    }
    assert.equal(secretIndex(target,195,680,4),undefined)
  }
})


test('secret lookup is per hero, compacts after removal and resets with the match',()=>{
  const cards=discoveryCatalog({}).filter(secretStep)
  const g=new Match(cards)
  g.reset(0,0,0)
  const {ownHero:a,enemyHero:b}=g.arena
  const s=g.secrets
  s.arm({owner:a,card:cards[0]})
  s.arm({owner:b,card:cards[1]})
  s.arm({owner:a,card:cards[2]})
  assert.equal(s.at(a,0),cards[0])
  assert.equal(s.at(a,1),cards[2])
  assert.equal(s.at(b,0),cards[1])
  assert.equal(s.at(b,1),undefined)
  g.random=()=>0
  s.dispel(g,a)
  assert.equal(s.at(a,0),cards[2])
  assert.equal(s.at(a,1),undefined)
  s.clear()
  assert.equal(s.at(a,0),undefined)
})
