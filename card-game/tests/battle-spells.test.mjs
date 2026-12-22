import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {samples} from '../src/arena/spells.ts'
import {read} from '../src/arena/layout.ts'

function setup(kind,foe=7){
  const g=new Match([{kind:'spell',art:kind,...samples[kind]}])
  g.reset(7,1,foe)
  g.layout(390,844,read(null,'phone'))
  return g
}

for(const [kind,cost,ms,damage] of [['spark',1,34,1],['meteor',6,920,6],['chain',6,400,2]]){
  test(kind+' validates before spending and hits only at contact',()=>{
    const g=setup(kind),a=g.arena
    const id=kind==='meteor'?a.row(1)[1]:a.enemyHero,hp=a.shown[id]
    for(const invalid of [0,a.ownHero,-1,90])assert.ok(!g.cast(1,invalid))
    assert.equal(g.hand.mana,6)
    g.hand.setMana(cost-1)
    assert.ok(!g.cast(1,id))
    g.hand.setMana(6)
    assert.ok(g.cast(1,id))
    assert.equal(g.hand.mana,6-cost)
    assert.equal(g.hand.cards.length,0)
    assert.ok(!g.turn()&&!g.cast(1,id))
    g.advance(ms-1)
    assert.equal(a.shown[id],hp)
    g.layout(1280,720,read(null))
    g.advance(1)
    assert.equal(a.shown[id],hp-damage)
    g.reset()
    g.advance(3000)
    assert.equal(a.shown[id],hp)
    assert.equal(g.log.length,0)
    assert.equal(g.spells.contacts.size,0)
    assert.ok(!g.locked)
  })
}
test('chain preserves dead slots until all contacts and spends once',()=>{
  const g=setup('chain'),a=g.arena,ids=a.row(1)
  const hits=[]
  const record=h=>hits.push(h.to)
  assert.ok(g.cast(1,ids[2]))
  g.advance(400,record)
  assert.equal(a.shown[ids[2]],0)
  assert.deepEqual(g.ids(1),ids)
  g.advance(999,record)
  assert.equal(hits.length,4)
  g.advance(1,record)
  assert.equal(hits[0],ids[2])
  assert.equal(new Set(hits).size,5)
  assert.equal(g.log.length,1)
  assert.equal(g.log[0].match(/маны/g).length,1)
  assert.ok(g.advance(600,record))
  assert.deepEqual(g.ids(1),a.row(1))
  g.layout(390,844,read(null,'phone'))
  g.field.advance(400)
  assert.ok(g.turn())
})
test('chain stops on a short board or lethal hero contact even in one long frame',()=>{
  for(const [foe,hp,count] of [[0,24,1],[2,24,3],[7,2,1]]){
    const g=setup('chain',foe),a=g.arena
    a.shown[a.enemyHero]=a.hp[a.enemyHero]=hp
    const hits=[]
    assert.ok(g.cast(1,a.enemyHero))
    assert.ok(g.advance(3000,h=>hits.push(h.to)))
    assert.equal(hits.length,count)
    assert.equal(new Set(hits).size,count)
    assert.ok(!g.casting)
  }
})

test('meteor only targets enemy units and rejects heroes before payment',()=>{
  for(let n=1;n<=7;n++)for(let i=0;i<n;i++){
    const g=setup('meteor',n),a=g.arena
    for(const id of [a.ownHero,a.enemyHero,a.row(0)[0]])assert.equal(g.cast(1,id),false)
    assert.equal(g.hand.mana,6)
    assert.ok(g.cast(1,a.row(1)[i]))
    g.advance(1600)
    assert.equal(a.shown[a.enemyHero],24)
  }
})
