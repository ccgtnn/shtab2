import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {attackDemo} from '../src/arena/stateDemo.ts'
import {read} from '../src/arena/layout.ts'
import {windCount,windChange} from '../src/arena/wind.ts'
import {windFrame} from '../src/animation/wind.ts'
import {windPreset} from '../src/scene/creature/windPreset.ts'

test('wind counts follow contact, not aim, and refill only on the friendly turn',()=>{
  const g=new Match(catalog())
  attackDemo(g)
  g.layout(390,844,read(null,'phone'))
  const [id,other,plain]=g.arena.row(0)
  assert.equal(windCount(g,plain),undefined)
  assert.equal(windCount(g,other),2)
  assert.equal(g.attack(id,id),false)
  assert.equal(windCount(g,id),2)
  for(const left of [1,0]){
    assert.ok(g.attack(id,g.arena.enemyHero))
    assert.equal(windCount(g,id,true),left+1)
    assert.equal(windCount(g,id),left)
    g.advance(5000)
    assert.equal(windCount(g,other),2)
  }
  g.turn()
  assert.equal(windCount(g,other),0)
  g.turn()
  assert.equal(windCount(g,id),2)
  g.states.grant(id,{freeze:true})
  assert.equal(windCount(g,id),0)
  g.states.silence(id)
  assert.equal(windCount(g,id),undefined)
})
test('live wind reactions persist across repaints without replaying a demo',()=>{
  const s={...windPreset(false),windfury:true,state:'normal',silence:'off',freeze:false}
  const start=windChange(2,1)
  const one=windChange(1,2,start)
  assert.equal(windChange(1,2.1,one),one)
  assert.ok(windFrame(s,2.1,one).burst>0)
  assert.ok(windFrame(s,2.5,one).pulse>.9)
  assert.equal(windFrame(s,20,one).left,1)
  const spent=windChange(0,21,one)
  assert.equal(windFrame({...s,state:'spent'},21.1,spent).left,0)
  assert.ok(windFrame({...s,state:'spent'},21.1,spent).burst>0)
  assert.equal(windFrame(s,22,spent).playing,false)
  assert.ok(windFrame(s,23.5,windChange(2,23,spent)).pulse>.9)
})
