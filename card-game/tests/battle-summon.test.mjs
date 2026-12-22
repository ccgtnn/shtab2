import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'

const card={name:'Страж',description:'',kind:'creature',cost:2,art:'06',attack:3,health:5}
function setup(phone,n=4){
  const game=new Match(Array.from({length:10},()=>({...card})))
  game.reset(n)
  const options=Object.freeze(read(null,phone?'phone':'desktop'))
  function layout(){
    const b=game.layout(phone?390:1280,phone?844:720,options)
    game.motion.place(game.hand.cards,b.hand,b.cards)
    return b
  }
  return {game,layout}
}
for(const phone of [true,false]){
 test('insert by stable ID at every gap, including the seventh unit · '+(phone?'phone':'PC'),()=>{
  for(let n=0;n<7;n++)for(let slot=0;slot<=n;slot++){
    const {game:g,layout}=setup(phone,n)
    const b=layout(),p=g.field.expanded()[slot]
    const before=g.arena.row(0)
    assert.ok(g.aim(6,p,phone,b))
    assert.ok(g.drop(p,b))
    const id=g.arena.row(0)[slot]
    assert.equal(g.arena.card(id),g.deck[5])
    assert.equal(g.arena.ready(id),false)
    assert.equal(g.arena.power(id),3)
    assert.equal(g.arena.baseHP[id],5)
    assert.deepEqual(g.arena.row(0).filter(i=>i!==id),before)
    assert.equal(g.hand.mana,4)
    assert.equal(g.hand.cards.length,9)
    assert.ok(!g.hand.cards.some(c=>c.id===6))
    assert.ok(!g.aim(2,p,phone,b))
    const next=layout()
    assert.deepEqual(g.field.points[id],next.sides[1].row[slot])
    assert.equal(new Set(next.sides[1].row.map(u=>u.y)).size,phone&&n===6?2:1)
    g.play.advance(700)
    assert.ok(g.turn())
    assert.ok(!g.aim(2,p,phone,next))
    assert.ok(g.turn())
    assert.ok(g.arena.ready(id))
    assert.equal(g.hand.mana,8)
  }
 })
}
test('cancel, off-row release, depleted mana and full row preserve cards',()=>{
 const {game:g,layout}=setup(true)
 const b=layout(),p=g.field.expanded()[1]
 g.aim(1,p,true,b)
 g.play.cancel()
 assert.equal(g.play.gap,undefined)
 g.aim(1,p,true,b)
 assert.ok(!g.drop({x:10,y:10},b))
 assert.equal(g.hand.mana,6)
 assert.equal(g.arena.row(0).length,4)
 g.hand.setMana(1)
 assert.ok(!g.aim(1,p,true,b))
 assert.equal(g.hand.cards.length,10)
 g.reset(7)
 assert.ok(!g.aim(1,p,true,layout()))
 assert.equal(g.hand.cards.length,10)
 assert.equal(g.log.length,0)
})
test('crossing to enemy half removes preview, then a new session clears previous summons',()=>{
 const {game:g,layout}=setup(false)
 const b=layout(),p=g.field.expanded()[2]
 g.aim(1,{x:p.x,y:b.mid-1},false,b)
 assert.equal(g.play.gap,undefined)
 g.aim(1,p,false,b)
 assert.ok(g.drop(p,b))
 layout()
 g.reset()
 layout()
 assert.equal(g.play.active,false)
 assert.deepEqual(g.arena.row(0),[0,1,2,3])
 assert.equal(g.hand.mana,6)
})

for(const phone of [true,false])test('whole friendly half selects nearest slot by x · '+(phone?'phone':'PC'),()=>{
  for(let n=0;n<7;n++){
    const {game:g,layout}=setup(phone,n)
    const b=layout(),slots=g.field.expanded()
    const before=g.arena.row(0)
    for(const y of [b.mid,b.hand.field-1]){
      for(const [i,slot] of slots.entries()){
        assert.ok(g.aim(1,{x:slot.x,y},phone,b))
        assert.deepEqual(g.play.gap,slot)
      }
    }
    for(const p of [{x:1,y:b.mid-1},{x:1,y:b.hand.field},{x:-1,y:b.mid},{x:b.w+1,y:b.mid}]){
      g.aim(1,p,phone,b)
      assert.equal(g.play.gap,undefined)
    }
    g.aim(1,{x:1,y:b.hand.field-1},phone,b)
    assert.deepEqual(g.play.gap,slots[0])
    assert.deepEqual(g.arena.row(0),before)
    assert.equal(g.hand.mana,6)
    assert.ok(g.drop({x:b.w-1,y:b.mid+1},b))
    assert.deepEqual(g.arena.row(0).slice(0,-1),before)
    assert.equal(g.hand.mana,4)
  }
})
test('top player gets the mirrored placement zone only',()=>{
  const {game:g}=setup(true,2)
  g.startDuel(g.deck,g.deck,()=>.99)
  for(let i=0;i<3;i++)assert.ok(g.turn())
  const b=g.layout(390,844,read(null,'phone'),true)
  g.motion.place(g.hand.cards,b.hand,b.cards)
  g.aim(1,{x:1,y:b.mid},true,b)
  assert.equal(g.play.gap,undefined)
  g.aim(1,{x:1,y:b.top+1},true,b)
  assert.deepEqual(g.play.gap,g.field.expanded()[0])
  assert.ok(g.drop({x:1,y:b.top+1},b))
})
