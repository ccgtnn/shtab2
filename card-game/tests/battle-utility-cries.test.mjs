import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {read} from '../src/arena/layout.ts'
import {utilityDemo} from '../src/arena/stateDemo.ts'

function setup(){
  const g=new Match(catalog())
  utilityDemo(g)
  return g
}
function drop(g,id,phone=false){
  const layout=()=>g.layout(phone?390:1280,phone?844:720,read(null,phone?'phone':'desktop'))
  const b=layout(),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(id,p,phone,b)&&g.drop(p,b))
  layout()
  g.play.advance(5000)
  g.advance(1)
}
test('healer restores only missing HP, preserves armor and cannot heal dead units',()=>{
  const g=setup(),a=g.arena
  const hp=a.shown[a.ownHero]
  drop(g,1,true)
  assert.ok(g.chooseCry(a.ownHero))
  assert.equal(a.shown[a.ownHero],hp+3)
  assert.equal(g.states.get(a.ownHero).armor,4)
  assert.equal(g.hand.mana,5)
  assert.match(g.log[0],/\+3 ОЗ/)
  const h=setup(),id=h.arena.row(0)[1]
  drop(h,1)
  assert.ok(h.chooseCry(id))
  assert.equal(h.arena.shown[id],h.arena.baseHP[id])
  assert.match(h.log[0],/\+2 ОЗ/)
  h.arena.destroy(id)
  assert.equal(h.arena.heal(id,3),0)
})
test('temporary attack stacks on either side, is removed by silence and expires on turn change',()=>{
  const g=setup(),a=g.arena
  const ally=a.row(0)[0],enemy=a.row(1)[1],before=a.power(ally)
  drop(g,2)
  assert.ok(!g.chooseCry(a.ownHero))
  assert.ok(g.chooseCry(ally))
  assert.equal(a.power(ally),before+2)
  g.states.boost(ally,2)
  assert.equal(a.power(ally),before+4)
  g.states.silence(ally)
  assert.equal(a.power(ally),before)
  assert.equal(a.power(enemy),7)
  assert.ok(g.turn())
  assert.equal(a.power(enemy),5)
})
test('boost into hunter checks current power, respects stealth, bypasses shield and armor, then triggers rattle and rebirth',()=>{
  const g=setup(),a=g.arena,id=a.row(1)[5]
  drop(g,2,true)
  assert.ok(g.chooseCry(id))
  assert.equal(a.power(id),7)
  g.states.grant(id,{armor:10,divine:true,rattle:2,rebirth:true})
  drop(g,3,true)
  assert.ok(!g.chooseCry(a.row(1)[0]))
  g.states.grant(id,{cloak:true})
  assert.ok(!g.chooseCry(id))
  g.states.grant(id,{cloak:false})
  assert.ok(g.chooseCry(id))
  assert.equal(a.shown[id],0)
  assert.equal(g.states.get(id).armor,10)
  assert.ok(g.states.get(id).divine)
  assert.ok(g.locked)
  g.advance(5000)
  assert.equal(a.shown[id],1)
  assert.equal(a.power(id),5)
  assert.equal(g.states.get(a.ownHero).armor,2)
  assert.equal(g.hand.mana,3)
  assert.ok(!g.resolving)
})
test('hunter validates power again at commit and skips the effect if no target exists',()=>{
  const g=setup(),id=g.arena.row(1)[1]
  drop(g,3)
  g.states.silence(id)
  assert.ok(!g.chooseCry(id))
  assert.equal(g.hand.mana,8)
  assert.ok(g.cancelCry())
  drop(g,3)
  assert.ok(!g.choosing)
  assert.equal(g.hand.mana,4)
  assert.equal(g.log.length,1)
})

test('sergeant changes attack damage, retaliation and neither base stats nor summon fatigue',()=>{
  const g=setup(),a=g.arena
  const from=a.row(0)[0],hp=a.shown[a.enemyHero]
  drop(g,2)
  assert.ok(g.chooseCry(from))
  assert.ok(!g.canAttack(a.row(0)[0]))
  assert.ok(g.attack(from,a.enemyHero))
  g.advance(1000)
  assert.equal(a.shown[a.enemyHero],hp-5)
  assert.ok(g.turn())
  assert.equal(a.power(from),3)
  const h=setup(),enemy=h.arena.row(1)[0],ally=h.arena.row(0)[1]
  drop(h,2)
  assert.ok(h.chooseCry(enemy))
  assert.ok(h.attack(ally,enemy))
  h.advance(1000)
  assert.equal(h.arena.shown[ally],0)
})

test('hunter ignores immune units, can destroy allies and preserves the row through pause',()=>{
  const g=setup(),a=g.arena
  const ally=a.row(0)[1],enemy=a.row(1)[1]
  g.states.boost(ally,2)
  g.states.grant(enemy,{barrier:true})
  drop(g,3)
  assert.ok(!g.chooseCry(enemy))
  assert.ok(g.chooseCry(ally))
  assert.equal(g.ids(0).length,5)
  a.paused=true
  g.advance(800)
  assert.ok(g.cries.death)
  a.paused=false
  g.advance(500)
  assert.equal(g.ids(0).length,4)
  assert.ok(g.needsLayout)
  g.reset()
  assert.ok(!g.cries.death&&!g.locked)
})
