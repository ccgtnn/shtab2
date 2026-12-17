import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {catalog} from '../src/arena/catalog.ts'
import {tokenDemo} from '../src/arena/stateDemo.ts'
import {read} from '../src/arena/layout.ts'

const deck=catalog()
const effect=name=>deck.find(c=>c.name===name).abilities.rattle
const pair=()=>effect('Хищник разлома')
const guard=()=>effect('Неотступный страж врат')
function game(n=7){
  const g=new Match(deck)
  g.reset(n,0,n)
  g.layout(1280,720,read(null))
  return g
}
function resolve(g,fallen,order){
  const rows=[g.arena.row(0),g.arena.row(1)]
  for(const id of fallen)g.arena.destroy(id)
  const q=new Aftermath(g,rows,order)
  q.advance(g,9000)
  return q
}
test('simultaneous deaths give leftmost source the last two spaces, earlier death overrides position',()=>{
  for(const earlier of [false,true]){
    const g=game(),a=g.arena,[l,r,...rest]=a.row(1)
    g.states.grant(l,{rattle:pair()})
    g.states.grant(r,{rattle:guard()})
    resolve(g,[r,l],earlier?new Map([[r,12],[l,2]]):undefined)
    const [x,y,...tail]=a.row(1)
    assert.deepEqual(tail,rest)
    assert.deepEqual([a.power(x),a.power(y)],[2,earlier?4:2])
    assert.equal(!!g.states.get(y).taunt,earlier)
    assert.ok(a.canTarget(x))
    assert.equal(g.log.length,2)
  }
})
test('a prior rebirth reserves its slot, the same source summons before its own rebirth',()=>{
  const g=game(),a=g.arena,[l,r]=a.row(0)
  g.states.grant(l,{rebirth:true})
  g.states.grant(r,{rattle:pair(),rebirth:true})
  resolve(g,[l,r])
  const ids=a.row(0)
  assert.equal(ids.length,7)
  assert.equal(ids[0],l)
  assert.ok(!ids.includes(r))
  assert.ok(g.justSummoned.has(ids[1]))
})
test('reciprocal token summons preserve both rows, ownership, fatigue, hand and mana',()=>{
  const g=game(),a=g.arena
  tokenDemo(g)
  g.layout(390,844,read(null,'phone'))
  const hand=g.hand.cards.slice(),mana=g.hand.mana
  assert.ok(g.attack(2,a.row(1)[2]))
  g.advance(1500)
  assert.ok(g.locked)
  g.layout(1280,720,read(null))
  g.advance(6000)
  assert.ok(g.needsLayout)
  g.layout(390,844,read(null,'phone'))
  g.field.advance(500)
  const token=a.row(0)[2]
  assert.equal(a.shown[token],1)
  assert.equal(a.power(token),2)
  assert.equal(a.row(1).length,7)
  assert.ok(!g.canAttack(token))
  assert.deepEqual(g.hand.cards,hand)
  assert.equal(g.hand.mana,mana)
  assert.ok(g.turn()&&g.turn()&&g.canAttack(token))
})
test('random hit kills a second source and resolves its rattle once even in a single long frame',()=>{
  for(const step of [17,8000]){
    const g=game(2),a=g.arena,id=a.row(1)[0]
    g.random=()=>0
    g.states.grant(0,{rattle:effect('Поднятый разведчик')})
    g.states.grant(id,{rattle:guard()})
    a.hurt(id,3)
    const rows=[a.row(0),a.row(1)]
    a.destroy(0)
    const q=new Aftermath(g,rows)
    for(let ms=0;ms<8000;ms+=step)if(q.advance(g,step))break
    assert.equal(g.log.length,2)
    assert.ok(g.states.get(a.row(1)[0]).taunt)
  }
})
test('silence cancels spawn, summoned cards skip battlecry and cannot spend mana',()=>{
  const g=game(3),a=g.arena
  const card=deck.find(c=>c.battlecry?.kind==='frostWave')
  g.states.grant(0,{rattle:pair()})
  g.states.silence(0)
  g.states.grant(1,{rattle:{kind:'summon',card,count:1}})
  resolve(g,[0,1])
  assert.equal(a.row(0).length,2)
  assert.equal(a.card(a.row(0)[0]),card)
  assert.ok(!g.cries.pending)
  assert.equal(g.log.length,1)
  assert.equal(g.hand.mana,6)
})

test('mass spell rebuilds both layouts once, reset during reveal removes all pending tokens',()=>{
  for(const phone of [false,true]){
    const g=game()
    tokenDemo(g)
    function layout(p){
      g.layout(p?390:1280,p?844:720,read(null,p?'phone':'desktop'))
    }
    layout(phone)
    assert.ok(g.cast(5))
    for(let i=0;i<100&&!g.aftermath?.revealing;i++)g.advance(50)
    assert.ok(g.aftermath?.revealing&&g.locked)
    layout(!phone)
    assert.equal(g.ids(1).length,7)
    const ids=[...g.aftermath.tokens.keys()]
    assert.equal(ids.length,3)
    assert.ok(g.states.get(ids[2]).taunt)
    for(const id of ids)assert.ok(Number.isFinite(g.field.points[id].x))
    g.reset()
    g.advance(3000)
    assert.ok(!g.aftermath&&!g.locked)
    assert.deepEqual(g.log,[])
    for(const id of ids)assert.equal(g.arena.card(id),undefined)
  }
})
