import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {read} from '../src/arena/layout.ts'
import {cryDemo} from '../src/arena/stateDemo.ts'

function setup(index=0,phone=false,n=4,foe=7){
  const g=new Match(catalog())
  cryDemo(g)
  const card=g.hand.cards[index].card
  g.reset(n,0,foe)
  g.hand.setMana(10)
  g.hand.add(card)
  const layout=()=>g.layout(phone?390:1280,phone?844:720,read(null,phone?'phone':'desktop'))
  const b=layout(),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(1,p,phone,b)&&g.drop(p,b))
  layout()
  return g
}
function land(g){
  g.play.advance(5000)
  g.advance(1)
}
for(const phone of [false,true])for(let n=0;n<7;n++)test('preview, cancel and commit '+n+' '+phone,()=>{
  const g=setup(0,phone,n)
  assert.equal(g.chooseCry(g.arena.enemyHero),false)
  assert.equal(g.hand.mana,10)
  assert.equal(g.arena.row(0).length,n)
  assert.equal(g.ids(0).length,n+1)
  land(g)
  assert.equal(g.turn(),false)
  assert.equal(g.chooseCry(g.ids(0)[0]),false)
  assert.ok(g.cancelCry())
  assert.equal(g.ids(0).length,n)
  assert.equal(g.hand.cards[0].id,1)
  assert.deepEqual(g.log,[])
  const h=setup(0,phone,n)
  land(h)
  const [hidden,to]=h.arena.row(1)
  h.states.grant(hidden,{cloak:true})
  assert.equal(h.chooseCry(hidden),false)
  assert.ok(h.chooseCry(to))
  assert.equal(h.hand.mana,9)
  assert.equal(h.hand.cards.length,0)
  assert.equal(h.arena.row(0).length,n+1)
  assert.ok(!h.states.get(to).freeze)
  assert.equal(h.turn(),false)
  h.advance(440)
  assert.ok(h.states.get(to).freeze)
  assert.equal(h.chooseCry(to),false)
  assert.equal(h.play.arrival,undefined)
})
test('both heroes can thaw on their own turns',()=>{
  for(const ally of [false,true]){
    const g=setup()
    land(g)
    const to=ally?g.arena.ownHero:g.arena.enemyHero
    assert.ok(g.chooseCry(to))
    g.advance(440)
    assert.ok(g.states.get(to).freeze)
    g.turn()
    if(!ally)g.turn()
    assert.ok(!g.states.get(to).freeze)
  }
})
test('Eyra hits the whole enemy row once, ignores spell power, resolves deaths and rebirth',()=>{
  const g=setup(1)
  const [shield,immune,dead,hidden,armored]=g.arena.row(1)
  g.states.grant(0,{spellPower:3})
  g.states.grant(shield,{divine:true})
  g.states.grant(immune,{barrier:true})
  g.states.grant(dead,{rebirth:true,rattle:2})
  g.states.grant(hidden,{cloak:true})
  g.states.grant(armored,{armor:1})
  land(g)
  for(let i=0;i<90;i++)g.advance(50)
  assert.deepEqual([shield,immune,dead,hidden,armored].map(id=>g.arena.shown[id]),[4,6,1,3,2])
  assert.ok(!g.states.get(shield).divine)
  assert.ok(g.states.get(immune).barrier&&!g.states.get(immune).freeze)
  assert.ok(g.states.get(shield).freeze&&!g.states.get(dead).freeze)
  assert.equal(g.states.get(g.arena.ownHero).armor,2)
  assert.equal(g.arena.shown[g.arena.enemyHero],24)
  assert.equal(g.hand.mana,3)
  assert.ok(!g.resolving)
})
test('no legal targets still spends mana, summons once and skips the effect',()=>{
  const card={...catalog().find(c=>c.battlecry?.kind==='freeze'),battlecry:{kind:'freeze',target:'creature'}}
  const g=new Match([card])
  g.reset(0,1,1)
  const [enemy]=g.arena.row(1)
  g.states.grant(enemy,{cloak:true})
  const b=g.layout(390,844,read(null,'phone')),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
  land(g)
  assert.equal(g.choosing,undefined)
  assert.equal(g.hand.mana,5)
  assert.equal(g.arena.row(0).length,1)
  assert.equal(g.log.length,1)
  assert.ok(!g.states.get(enemy).freeze&&!g.resolving)
})
test('rotation preserves the preview, friendly targets and reset release the input lock',()=>{
  const g=setup()
  land(g)
  const [ally]=g.arena.row(0)
  const pending=g.choosing
  g.layout(390,844,read(null,'phone'))
  assert.equal(g.choosing,pending)
  assert.ok(g.chooseCry(ally))
  g.advance(440)
  assert.ok(g.states.get(ally).freeze)
  const h=setup()
  h.reset()
  land(h)
  assert.ok(!h.choosing&&!h.resolving)
})
test('shard contacts once after gathering and flight, even after rotation and pause',()=>{
  const g=setup()
  land(g)
  const to=g.arena.enemyHero,hp=g.arena.shown[to]
  let cracks=0
  g.cries.ice.onContact=()=>cracks++
  assert.ok(g.chooseCry(to))
  const shot=g.cries.ice.shot
  assert.deepEqual([shot.variant,shot.power,shot.flight,shot.from,shot.to],['shard',.76,300,g.arena.row(0)[0],to])
  g.advance(230)
  g.layout(390,844,read(null,'phone'))
  g.arena.paused=true
  g.advance(1000)
  g.arena.paused=false
  g.advance(209)
  assert.equal(cracks,0)
  assert.equal(g.log.length,1)
  assert.ok(!g.states.get(to).freeze&&g.locked)
  g.advance(1)
  assert.equal(cracks,1)
  assert.ok(g.states.get(to).freeze&&!g.locked)
  g.advance(3000)
  assert.ok(g.states.get(to).freeze)
  assert.equal(g.cries.ice.shot,undefined)
  assert.equal(g.arena.shown[to],hp)
  assert.equal(g.log.length,2)
  assert.equal(cracks,1)
})
test('reset cancels a shard in flight',()=>{
  const g=setup()
  land(g)
  const to=g.arena.ownHero
  assert.ok(g.chooseCry(to))
  g.advance(300)
  g.reset()
  g.advance(1000)
  assert.ok(!g.states.get(to).freeze&&!g.locked)
  assert.deepEqual(g.log,[])
})
test('freeze skips immune heroes and units on both sides, divine shield stays intact',()=>{
  const g=setup()
  land(g)
  const [enemy,shield]=g.arena.row(1)
  for(const id of [enemy,g.arena.row(0)[0],g.arena.ownHero,g.arena.enemyHero]){
    g.states.grant(id,{barrier:true})
    assert.equal(g.chooseCry(id),false)
    assert.equal(g.hand.mana,10)
  }
  g.states.grant(shield,{divine:true})
  assert.ok(g.chooseCry(shield))
  g.advance(440)
  assert.ok(g.states.get(shield).freeze&&g.states.get(shield).divine)
})
test('immunity gained in flight prevents freeze and its history event',()=>{
  const g=setup()
  land(g)
  const to=g.arena.enemyHero
  assert.ok(g.chooseCry(to))
  g.states.grant(to,{barrier:true})
  g.advance(440)
  assert.ok(!g.states.get(to).freeze)
  assert.equal(g.log.length,1)
})

test('wave starts at board center and contacts once together with damage, across pause and rotation',()=>{
  const g=setup(1),events=[]
  g.cries.frost.cue=(_,key)=>events.push(key)
  const enemy=g.arena.row(1)[0],hp=g.arena.shown[enemy]
  land(g)
  const cast=g.cries.frost.cast
  assert.equal(cast.from.x,640)
  assert.equal(cast.from.y,g.play.minY)
  assert.deepEqual(cast.targets,g.arena.row(1))
  assert.equal(cast.variant,'wave')
  g.advance(cast.flightMs-1)
  g.arena.paused=true
  g.advance(2000)
  g.arena.paused=false
  g.layout(390,844,read(null,'phone'))
  assert.equal(cast.from.x,195)
  assert.deepEqual(events,['cast'])
  assert.equal(g.arena.shown[enemy],hp)
  assert.ok(!g.states.get(enemy).freeze)
  g.advance(1)
  assert.deepEqual(events,['cast','hit'])
  assert.equal(g.arena.shown[enemy],hp-2)
  assert.ok(g.states.get(enemy).freeze)
  g.advance(5000)
  assert.equal(events.length,2)
  assert.ok(!g.cries.frost.cast)
})

test('reset cancels wave and pending damage',()=>{
  const g=setup(1,true),events=[]
  g.cries.frost.cue=(_,key)=>events.push(key)
  land(g)
  g.reset()
  const hp=g.arena.shown.slice()
  g.advance(2000)
  assert.deepEqual(events,['cast'])
  assert.deepEqual(g.arena.shown,hp)
  assert.ok(!g.cries.frost.cast)
})

test('wave covers each formation and skips an empty row on both layouts',()=>{
  for(const phone of [false,true])for(let n=0;n<=7;n++){
    const g=setup(1,phone,Math.max(0,n-1),n)
    land(g)
    const cast=g.cries.frost.cast
    if(!n){
      assert.ok(!cast&&!g.locked)
      assert.equal(g.hand.mana,3)
      continue
    }
    assert.equal(cast.targets.length,n)
    assert.equal(cast.from.x,phone?195:640)
    for(const id of cast.targets){
      const {x,y,r}=g.field.points[id]
      assert.ok(Number.isFinite(x+y)&&r>0)
    }
    g.advance(cast.flightMs)
    assert.equal(g.spells.contacts.size,n)
    g.advance(1)
    assert.equal(cast.targets.length,n)
  }
})
