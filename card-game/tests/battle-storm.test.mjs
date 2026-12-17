import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {samples} from '../src/arena/spells.ts'
import {read} from '../src/arena/layout.ts'
import {rowBand,overRow} from '../src/arena/aiming.ts'

function setup(kind,n=7){
  const g=new Match([{...samples[kind],kind:'spell',art:kind}])
  g.reset(4,1,n)
  const b=g.layout(390,844,read(null,'phone'))
  return {g,a:g.arena,b}
}

for(const [kind,ms,cost,damage] of [['bolt',355,3,3],['judgment',505,5,5]]){
  test(kind+' strikes once despite the lingering flashes',()=>{
    const {g,a}=setup(kind)
    const cues=[]
    g.spells.magic.onCue=cue=>cues.push(cue)
    assert.ok(!g.cast(1)&&!g.cast(1,a.ownHero))
    assert.ok(g.cast(1,a.enemyHero))
    assert.equal(g.hand.mana,6-cost)
    g.advance(ms-1)
    assert.equal(a.shown[a.enemyHero],24)
    g.advance(1)
    assert.equal(a.shown[a.enemyHero],24-damage)
    g.advance(200)
    assert.ok(g.casting)
    g.advance(1000)
    assert.equal(a.shown[a.enemyHero],24-damage)
    assert.equal(g.log.length,1)
    assert.deepEqual(cues,kind==='bolt'?['shortCharge']:[])
  })
}

test('tempest is one play and one simultaneous contact per living enemy, with delayed reflow',()=>{
  for(let n=1;n<=7;n++){
    const {g,a,b}=setup('tempest',n)
    const row=a.row(1),hp=a.shown.slice(),hits=[],cues=[]
    const band=rowBand(b.sides[0].row,b.w)
    assert.ok(overRow(band,g.field.points[a.enemyHero],{x:b.w/2,y:(band.top+band.bottom)/2}))
    assert.ok(!overRow(band,g.field.points[a.enemyHero],g.field.points[a.enemyHero]))
    g.spells.magic.onCue=cue=>cues.push(cue)
    assert.ok(!g.cast(1,a.enemyHero)&&!g.cast(1,row[0]))
    assert.ok(g.cast(1))
    assert.equal(g.hand.mana,0)
    assert.ok(!g.turn()&&!g.cast(1))
    g.advance(749)
    assert.deepEqual(a.shown,hp)
    g.layout(1280,720,read(null))
    g.advance(1,h=>hits.push(h.to))
    assert.deepEqual(hits,row)
    assert.deepEqual(cues,['begin','charge','arc'])
    for(const id of row)hp[id]=Math.max(0,hp[id]-2)
    assert.deepEqual(a.shown,hp)
    assert.deepEqual(g.ids(1),row)
    assert.equal(g.log.length,1)
    assert.ok(!g.advance(849))
    assert.ok(g.advance(1))
    assert.deepEqual(g.ids(1),row.filter(id=>hp[id]))
    g.layout(1280,720,read(null))
    g.field.advance(500)
    assert.ok(g.turn())
  }
})

test('empty row, insufficient mana and reset during charge cannot damage anyone',()=>{
  const {g,a}=setup('tempest',0)
  assert.ok(g.reason(1))
  assert.ok(!g.cast(1))
  assert.equal(g.hand.mana,6)
  assert.equal(g.hand.cards.length,1)
  g.reset()
  g.layout(1280,720,read(null))
  g.hand.setMana(5)
  assert.ok(!g.cast(1))
  g.hand.setMana(6)
  assert.ok(g.cast(1))
  g.advance(690)
  g.reset()
  g.advance(3000)
  assert.equal(g.log.length,0)
  assert.equal(a.tracks.length,0)
  assert.equal(a.row(1).length,7)
  assert.equal(g.hand.mana,6)
})
