import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'

function demo(){
  const g=new Match([{kind:'creature',art:'12',attack:6,health:3,name:'Страж',description:'',cost:2}])
  const layout=()=>g.layout(390,844,read(null,'phone'))
  layout()
  return {g,a:g.arena,layout}
}
test('both lose displayed attack at contact, survivors retain wounds and stable IDs',()=>{
  const {g,a,layout}=demo()
  const [first,,third]=a.row(1)
  assert.ok(!g.attack(0,1))
  assert.ok(g.attack(0,third))
  assert.ok(!g.turn())
  assert.ok(!g.attack(1,first))
  g.advance(229)
  assert.equal(a.shown[0],4)
  g.advance(1)
  assert.equal(a.shown[0],2)
  assert.equal(a.shown[third],0)
  assert.ok(g.advance(600))
  layout()
  assert.ok(!g.attack(1,first))
  g.field.advance(350)
  assert.equal(a.row(1).length,6)
  assert.equal(a.row(1)[0],first)
  assert.equal(a.baseHP[0],4)
  assert.ok(!g.attack(0,first))
  assert.ok(g.turn())
  assert.ok(!g.attack(1,first))
  assert.ok(g.turn())
  assert.ok(g.attack(0,a.enemyHero))
  g.advance(900)
  assert.equal(a.shown[0],2)
  assert.equal(a.shown[a.enemyHero],21)
})
test('simultaneous deaths reflow both rows and free a space for a tired summon',()=>{
 const {g,a,layout}=demo()
 const third=a.row(1)[2]
 assert.ok(g.attack(2,third))
 g.advance(850)
 const b=layout()
 g.field.advance(350)
 assert.deepEqual(a.row(0),[0,1,3])
 assert.equal(a.row(1).length,6)
 g.motion.place(g.hand.cards,b.hand,b.cards)
 const p=g.field.expanded()[1]
 assert.ok(g.aim(1,p,true,b))
 assert.ok(g.drop(p,b))
 layout()
 g.play.advance(800)
 const id=a.row(0)[1]
 assert.ok(!g.attack(id,a.enemyHero))
 g.turn();g.turn()
 assert.ok(g.attack(id,a.enemyHero))
 g.advance(850)
 assert.equal(a.shown[a.enemyHero],18)
})
test('enemy hero defeat locks play until reset',()=>{
 const {g,a,layout}=demo()
 for(let i=0;i<5;i++){
   assert.ok(g.attack(1,a.enemyHero))
   g.advance(800)
   layout()
   if(i<4){g.turn();g.turn()}
 }
 assert.equal(a.shown[a.enemyHero],0)
 assert.ok(!g.attack(0,a.enemyHero))
 assert.ok(!g.turn())
 g.reset()
 layout()
 assert.equal(a.shown[a.enemyHero],24)
 assert.ok(g.canAttack(0))
})
