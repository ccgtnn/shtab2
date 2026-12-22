import test from 'node:test'
import assert from 'node:assert/strict'
import {board,device,read} from '../src/arena/layout.ts'
import {phone,desktop} from '../src/heroes/settings.ts'
import {secretColor} from '../src/arena/secretTarget.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {secretStep} from '../src/arena/secrets.ts'

test('glass follows the faction of the played secret rather than its slot',()=>{
  assert.equal(phone.sphere,desktop.sphere)
  assert.equal(phone.sphere,'B')
  const cards=discoveryCatalog({}).filter(secretStep)
  const mirage=cards.filter(c=>c.faction==='mirage')
  assert.ok(mirage.length>1)
  assert.deepEqual([...new Set(mirage.map(secretColor))],['#E9B668'])
  assert.equal(new Set(cards.map(secretColor)).size,3)
})

test('the lower portrait and its orbs clear the nearest unit and its ready arrow',()=>{
  for(const [w,h] of [[320,568],[390,844],[1366,768],[1920,1080]])for(const active of [false,true]){
    for(const n of [1,3,6,7])for(const hand of [1,10]){
      const b=board(w,h,{...read(null,device(w,h)),hand,ally:n,foe:n},active)
      const lower=b.sides.find(s=>!s.top)
      for(const p of lower.row){
        assert.ok(lower.y-p.y>=1.2*b.hero+1.31*p.r+3,[w,n,hand,lower.y-p.y])
      }
    }
  }
})
