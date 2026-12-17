import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {fireTiming} from '../src/animation/firePath.ts'

const spell={kind:'spell',spell:'fireball',cost:4,name:'Сфера',art:'fire',description:''}
function setup(){
 const g=new Match([spell,{...spell,cost:3}])
 g.reset(7)
 g.layout(390,844,read(null,'phone'))
 return g
}
test('sphere costs once and deals four only at contact on a full board',()=>{
 const g=setup(),a=g.arena
 const [first,second]=a.row(1)
 assert.ok(g.cast(1,second))
 assert.equal(g.hand.mana,2)
 assert.equal(g.hand.cards.length,1)
 assert.ok(!g.turn()&&!g.attack(0,first)&&!g.cast(1,first))
 g.advance(529)
 assert.equal(a.shown[second],6)
 g.advance(1)
 assert.equal(a.shown[second],2)
 g.advance(900)
 assert.equal(a.shown[first],4)
 assert.equal(a.shown[second],2)
 assert.equal(g.log.length,1)
 assert.equal(fireTiming.fireball.damage,3)
 assert.ok(!g.cast(2,a.enemyHero))
 assert.equal(g.hand.mana,2)
})
test('invalid targets, wrong turn and reset have no delayed effect',()=>{
 const g=setup(),a=g.arena
 for(const id of [0,a.ownHero,-1,100])assert.ok(!g.cast(1,id))
 assert.ok(g.turn())
 assert.ok(!g.cast(1,a.enemyHero))
 assert.equal(g.hand.mana,6)
 assert.equal(g.hand.cards.length,2)
 g.turn()
 assert.ok(g.cast(1,a.enemyHero))
 g.advance(410)
 g.reset()
 g.advance(2000)
 assert.equal(a.shown[a.enemyHero],24)
 assert.equal(g.log.length,0)
 assert.equal(g.shot,undefined)
})
test('spell kills, reflows and hits the enemy hero after resize',()=>{
 const g=setup(),a=g.arena
 assert.ok(g.cast(1,a.row(1)[0]))
 g.advance(300)
 const layout=()=>g.layout(1280,720,read(null))
 layout()
 g.advance(1200)
 layout()
 g.field.advance(400)
 assert.equal(a.row(1).length,6)
 g.turn();g.turn()
 assert.ok(g.cast(2,a.enemyHero))
 g.advance(1800)
 assert.equal(a.shown[a.enemyHero],20)
 assert.equal(g.log.length,2)
})
