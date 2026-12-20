import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {position} from './tacticsFixture.mjs'

for(const [w,h,profile] of [[1366,768,'desktop'],[390,844,'phone']]){
  test('layout consumes one pending reflow and reset cancels movement · '+profile,()=>{
    const g=new Match([]),options=read(null,profile)
    const layout=()=>g.layout(w,h,options)
    g.reset(6,0,7)
    const before=layout()
    assert.equal(new Set(before.sides[1].row.map(p=>p.y)).size,1)
    g.arena.insert({kind:'creature',attack:1,health:1,name:'A',art:'06'},6,true)
    g.rowChanged()
    assert.ok(g.needsLayout&&g.locked)
    const b=layout()
    assert.equal(new Set(b.sides[1].row.map(p=>p.y)).size,profile==='phone'?2:1)
    assert.ok(!g.needsLayout&&g.field.moving)
    g.field.advance(300)
    assert.deepEqual(g.ids(0).map(id=>g.field.points[id]),b.sides[1].row)
    layout()
    assert.ok(!g.field.moving)
    g.rowChanged()
    g.reset(1,0,0)
    layout()
    assert.ok(!g.field.moving&&!g.needsLayout)
  })

  test('control return and lethal burn keep the death row stationary · '+profile,()=>{
    const g=position([[2,4],[2,1]],30),a=g.arena
    const [loan,burning]=a.row(1)
    assert.ok(a.takeControl(loan,0,true,true))
    g.states.grant(burning,{burn:1,rattle:{kind:'draw',step:{action:'draw',target:'deck',amount:1}}})
    assert.ok(g.turn())
    const options=read(null,profile)
    const b=g.layout(w,h,options)
    assert.ok(g.aftermath&&!g.aftermath.revealing)
    assert.equal(g.ids(0).length,2)
    assert.deepEqual(a.row(0),[loan])
    assert.ok(!g.field.moving)
    assert.deepEqual(g.ids(0).map(id=>g.field.points[id]),b.sides[1].row)
    for(let i=0;i<100&&g.aftermath;i++)g.advance(50)
    assert.ok(!g.aftermath&&g.needsLayout)
    const next=g.layout(w,h,options)
    g.field.advance(300)
    assert.deepEqual(g.field.points[loan],next.sides[1].row[0])
  })
}
