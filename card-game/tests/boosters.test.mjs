import test from 'node:test'
import assert from 'node:assert/strict'
import {Pack,deal,layout,arrival} from '../src/boosters/pack.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'

const pool=discoveryCatalog({})
test('demo packs · release cards only, fixed showcase, different illustrations each round',()=>{
  const first=deal(pool,0,true)
  assert.equal(new Set(first).size,5)
  assert.equal(new Set(first.map(c=>c.rarity)).size,4)
  assert.ok(first.every(c=>c.releaseId&&!c.token))
  assert.ok(deal(pool,1,true).every((c,i)=>c!==first[i]))
  assert.ok(!deal(pool,2,false).some(c=>c.rarity==='legendary'))
})
test('pack · lock until arrival, no duplicate reveal and legendary finale last',()=>{
  const pack=new Pack(deal(pool,0,true))
  assert.equal(pack.reveal(0),false)
  pack.advance(arrival)
  assert.ok(pack.reveal(1))
  assert.ok(!pack.reveal(1))
  pack.all()
  const cues=pack.advance(10000)
  assert.equal(cues.length,5)
  assert.equal(pack.cards[cues.at(-1)].rarity,'legendary')
  assert.ok(pack.done)
  pack.all()
  assert.deepEqual(pack.advance(1000),[])
})
test('pack · responsive rows stay inside the stage with room for labels',()=>{
  for(const [w,h] of [[1366,520],[390,550],[320,360],[720,215],[768,825]]){
    const points=layout(w,h)
    assert.equal(points.length,5)
    for(const [i,p] of points.entries()){
      assert.ok(Math.abs(p.x)+p.w/2<=w/2&&Math.abs(p.y)+p.h/2+12<=h/2+.01)
      for(const q of points.slice(i+1))assert.ok(Math.abs(p.x-q.x)>p.w||Math.abs(p.y-q.y)>p.h+12)
    }
  }
})
test('pack · individual legendary reveal blocks other turns until the card returns',()=>{
  const pack=new Pack(deal(pool,0,true))
  pack.advance(arrival)
  const i=pack.cards.findIndex(c=>c.rarity==='legendary')
  assert.ok(pack.reveal(i))
  pack.all()
  assert.ok(!pack.reveal(0))
  assert.deepEqual(pack.advance(729),[])
  assert.deepEqual(pack.advance(1),[i])
  pack.advance(pack.duration(i)-730)
  assert.ok(pack.reveal(0))
  assert.ok(!pack.reveal(-1))
})
