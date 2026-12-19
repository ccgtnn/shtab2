import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,duelDeck} from '../src/arena/catalog.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'

const cards=duelDeck(catalog())
const unit={name:'Страж',description:'',kind:'creature',cost:1,art:'06',attack:3,health:5}
const spark=cards.find(c=>c.spell==='spark')
function start(first=cards,second=cards){
  const game=new Match(cards)
  game.random=()=>.9999
  game.startDuel(first,second)
  return game
}
test('one of each playable definition, independent draw piles and mana',()=>{
  assert.equal(cards.length,30)
  assert.equal(new Set(cards.map(c=>c.cardId)).size,30)
  const g=start(),[a,b]=g.duel.players
  assert.deepEqual([a.remaining,b.remaining,a.hand.mana,b.hand.mana],[26,26,1,0])
  assert.equal(a.hand.cards[0].card,cards.at(-1))
  assert.equal(g.hand,a.hand)
  for(let i=0;i<20;i++)assert.ok(g.turn())
  assert.deepEqual([a.remaining,b.remaining,a.maximum,b.maximum],[16,16,10,10])
  assert.equal(g.duel.draw,'burn')
  assert.equal(g.hand.cards.length,10)
  assert.equal(g.arena.shown[g.arena.ownHero],30)
})
for(const fixed of [false,true])for(const phone of [true,false])test((fixed?'PvE ':'local ')+'second player summons, attacks and returns board · '+(phone?'phone':'desktop'),()=>{
  const g=start(cards,Array(10).fill(unit)),a=g.arena
  const one=a.ownHero,two=a.enemyHero
  const layout=()=>{
    const b=g.layout(phone?390:1366,phone?844:768,read(null,phone?'phone':'desktop'),fixed&&g.duel.active.seat===1)
    g.motion.place(g.hand.cards,b.hand,b.cards)
    return b
  }
  layout()
  assert.ok(g.turn())
  assert.equal(a.ownHero,two)
  const b=layout(),p=g.field.expanded()[0]
  assert.equal(p.y<b.mid,fixed)
  assert.equal(g.field.points[two].y<b.mid,fixed)
  assert.equal(g.field.points[one].y>b.mid,fixed)
  assert.equal(b.cards.length,fixed?4:5)
  assert.equal(g.hand.cards.length,5)
  assert.ok(g.aim(1,p,phone,b)&&g.drop(p,b))
  const id=a.row(0)[0]
  assert.ok(!g.turn())
  layout()
  g.play.advance(900)
  assert.equal(g.hand.mana,0)
  assert.equal(g.readiness(id),"tired")
  assert.ok(!g.attack(id,one))
  assert.ok(g.turn())
  layout()
  assert.ok(g.field.points[id].y<g.field.points[one].y)
  assert.deepEqual(a.row(1),[id])
  assert.ok(!g.attack(id,two))
  assert.ok(g.turn())
  layout()
  assert.equal(g.readiness(id),"ready")
  assert.ok(g.attack(id,one))
  assert.ok(!g.turn())
  g.advance(5000)
  assert.equal(a.shown[one],27)
  assert.ok(g.turn())
  assert.equal(a.ownHero,one)
  assert.equal(a.shown[two],30)
})
test('opposing spell uses its own mana and targets the first hero',()=>{
  const g=start(cards,Array(9).fill(spark)),a=g.arena,first=a.ownHero
  assert.ok(g.turn())
  g.layout(390,844,read(null,'phone'))
  assert.ok(!g.cast(1,a.ownHero))
  assert.ok(g.cast(1,first))
  g.advance(5000)
  assert.equal(a.shown[first],29)
  assert.equal(g.duel.rival.hand.mana,1)
  assert.equal(g.hand.mana,0)
})
test('discount stays with its owner across handoffs, reset restores demo',()=>{
  const g=start(),a=g.arena
  const id=a.insert(unit,0)
  g.states.grant(id,{aura:{kind:'discount',amount:1}})
  const spell={...spark,cost:4}
  assert.equal(g.hand.cost(spell),3)
  assert.ok(g.turn())
  assert.equal(g.hand.cost(spell),4)
  assert.equal(g.duel.rival.hand.cost(spell),3)
  g.reset()
  assert.equal(g.duel,undefined)
  assert.equal(g.hand.mana,6)
  assert.equal(a.shown[a.enemyHero],24)
  assert.equal(g.states.get(a.ownHero).armor,4)
})
test('empty decks deal independent escalating damage through armor and stop on lethal',()=>{
  const g=start([],[]),a=g.arena,first=a.ownHero,second=a.enemyHero
  g.states.grant(second,{armor:1})
  assert.ok(g.turn())
  assert.equal(a.shown[second],30)
  assert.equal(g.states.get(second).armor,0)
  assert.ok(g.turn())
  assert.equal(a.shown[first],27)
  while(g.duel.turn<20&&g.turn()){}
  assert.equal(g.duel.turn,15)
  assert.equal(a.shown[first],0)
  assert.equal(a.shown[second],3)
  assert.ok(!g.turn())
})
