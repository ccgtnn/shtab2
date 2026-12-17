import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../src/arena/catalog.ts'
import {attackDemo} from '../src/arena/stateDemo.ts'
import {accepts} from '../src/arena/targets.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'

function setup(card){
  const g=new Match(catalog())
  assert.equal(g.hand.cards.some(c=>c.card.abilities),false)
  attackDemo(g)
  const layout=()=>g.layout(390,844,read(null,'phone'))
  const b=layout(),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(card,p,true,b)&&g.drop(p,b))
  const id=g.play.arriving
  layout()
  g.play.advance(800)
  g.field.advance(800)
  return {g,id,hero:g.arena.enemyHero,row:g.arena.row(1)}
}

test('charge can hit the hero immediately but respects taunt and stealth',()=>{
  const {g,id,hero,row}=setup(1)
  g.states.grant(row[0],{taunt:true})
  assert.ok(!g.attack(id,hero))
  g.states.grant(row[0],{cloak:true})
  assert.ok(!g.attack(id,row[0])&&g.attack(id,hero))
  g.advance(5000)
  assert.ok(!g.canAttack(id))
})

test('rush restricts aim and execution until the next friendly turn',()=>{
  const {g,id,hero,row}=setup(2)
  assert.ok(!accepts(g,'attack',hero,id)&&!g.attack(id,hero))
  assert.ok(g.attack(id,row[1]))
  g.advance(5000)
  assert.ok(!g.canAttack(id)&&g.turn()&&g.turn()&&g.attack(id,hero))
})

test('rush cannot start targeting if all enemy units are hidden',()=>{
  const {g,id,row}=setup(2)
  row.forEach(to=>g.states.grant(to,{cloak:true}))
  assert.ok(!g.canAttack(id))
  assert.equal(g.readiness(id),'normal')
})

test('windfury keeps fatigue, grants two attacks and refreshes next turn',()=>{
  const {g,id,hero}=setup(3)
  assert.equal(g.readiness(id),'tired')
  assert.ok(!g.attack(id,hero)&&g.turn()&&g.turn())
  for(let i=0;i<2;i++){
    assert.ok(g.attack(id,hero))
    assert.ok(!g.attack(id,hero))
    g.advance(5000)
  }
  assert.ok(!g.attack(id,hero)&&g.turn()&&g.turn()&&g.attack(id,hero))
})

test('charge plus windfury grants two immediate attacks',()=>{
  const {g,id,hero}=setup(1)
  g.states.grant(id,{windfury:true})
  for(let i=0;i<2;i++){
    assert.ok(g.attack(id,hero))
    g.advance(5000)
  }
  assert.ok(!g.attack(id,hero))
})

test('silencing a veteran after one attack cannot refund the attack',()=>{
  const {g,hero}=setup(3)
  assert.ok(g.attack(1,hero))
  g.advance(5000)
  assert.ok(g.canAttack(1)&&g.cast(4,1))
  g.advance(5000)
  assert.ok(g.arena.spent.has(1)&&!g.canAttack(1))
  assert.ok(g.turn()&&g.turn()&&g.attack(1,hero))
  g.advance(5000)
  assert.ok(!g.canAttack(1))
})

for(const card of [1,2])test('silence restores summon fatigue for demo card '+card,()=>{
  const {g,id}=setup(card)
  assert.ok(g.canAttack(id)&&g.cast(4,id))
  g.advance(5000)
  assert.equal(g.readiness(id),'tired')
  assert.ok(!g.canAttack(id)&&g.turn()&&g.turn()&&g.canAttack(id))
})
