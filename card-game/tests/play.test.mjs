import test from 'node:test'
import assert from 'node:assert/strict'
import {Hand} from '../src/domain/cards.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {Arena} from '../src/animation/arena.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {presets} from '../src/animation/presets.ts'
import {handArea,slots} from '../src/animation/handLayout.ts'
import {rim} from '../src/scene/aim.ts'

function setup(spell='spark',cost=1){
  const arena=new Arena(3),time=new Timeline(arena,deathDefaults)
  const hand=new Hand()
  const card={kind:'spell',spell,cost,name:spell,description:'',art:''}
  for(let i=0;i<6;i++)hand.add(card)
  const area=n=>handArea(390,720,true,n)
  time.resize(390,area(6).field,true)
  time.hand.sync(hand.cards,area(6))
  time.advance(1200)
  const play=(id,to)=>hand.play(id,kind=>time.startSpell(kind,to,1,presets.medium))
  return {arena,time,hand,area,play}
}

test('cancel, insufficient mana, creature, invalid and dead targets preserve the hand',()=>{
  const {arena,time,hand,play}=setup()
  hand.add({kind:'creature',cost:1,name:'',art:'',description:'',attack:1,health:1})
  const before=[...hand.cards]
  assert.equal(hand.play(1,()=>false),false)
  assert.equal(play(7,4),false)
  hand.setMana(0)
  assert.equal(play(1,4),false)
  hand.setMana(10)
  assert.equal(play(1,-1),false)
  assert.equal(play(1,0),false)
  arena.paused=true
  assert.equal(play(1,3),false)
  arena.paused=false
  arena.attack(0,3)
  assert.equal(play(1,3),false)
  time.advance(1500)
  assert.equal(arena.shown[3],0)
  assert.equal(play(1,3),false)
  assert.deepEqual(hand.cards,before)
  assert.equal(hand.mana,10)
})

for(const [kind,cost,contact] of [['spark',1,34],['fireball',3,530],['judgment',5,505],['meteor',6,920]]){
  test(kind+' commits once, contacts live hero during 6 → 5 reflow',()=>{
    const {arena,time,hand,area,play}=setup(kind,cost)
    const hero=arena.enemyHero
    time.hand.lift(3)
    time.advance(150)
    assert.ok(play(3,hero))
    assert.equal(play(3,4),false)
    assert.equal(play(4,hero),false)
    assert.equal(hand.mana,10-cost)
    assert.deepEqual(hand.cards.map(c=>c.id),[1,2,4,5,6])
    time.hand.consume(3)
    time.hand.sync(hand.cards,area(5))
    time.setFieldHeight(area(5).field,true)
    time.advance(contact-1)
    assert.equal(arena.shown[hero],30)
    const [hit]=time.advance(1)
    assert.equal(arena.shown[hero],30-cost)
    assert.deepEqual(time.sample(hit).b,rim(time.points[hero]))
    assert.equal(time.targetAt(time.points[hero]),-1)
    time.advance(1000)
    assert.equal(time.targetAt(time.points[hero]),hero)
    assert.equal(time.height,area(5).field)
    assert.equal(time.hand.views.size,5)
    assert.equal(time.hand.active,false)
    hand.cards.forEach(({id},i)=>assert.deepEqual(time.hand.views.get(id).pose,{...slots(area(5),5)[i],alpha:1}))
  })
}

test('independent targets launch in parallel, free magic leaves mana and cards alone',()=>{
  const {arena,time,hand,play}=setup('fireball',3)
  assert.ok(play(1,4))
  assert.ok(play(2,5))
  assert.equal(time.canCast('fireball',4),false)
  assert.equal(time.canCast('spark',3),true)
  assert.ok(time.startSpell('spark',3,1,presets.medium))
  assert.equal(hand.mana,4)
  assert.equal(hand.cards.length,4)
  assert.deepEqual(time.advance(530).map(hit=>hit.to),[3,4,5])
  assert.equal(arena.shown[3],1)
})

for(const pointerType of ['mouse','touch']){
  for(const delay of [0,400])test(pointerType+' pulls through the upper row in '+delay+' ms, cancels and confirms once',async t=>{
    const {handInput}=await import('../src/handInput.ts')
    globalThis.window=new EventTarget()
    t.after(()=>{delete globalThis.window})
    const {time,hand,play}=setup()
    const field=Object.assign(new EventTarget(),{
      getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){},
    })
    let selected,confirmed=0
    handInput(field,time.hand,()=>time.height,{
      select:id=>{selected=id},
      aim(id){time.hand.lift(id);return true},
      end(event){
        time.hand.lift()
        if(event&&play(selected,time.targetAt({x:event.clientX,y:event.clientY})))confirmed++
      },
    })
    let stamp=0
    function send(type,{x,y}){
      const event=new Event('pointer'+type)
      Object.defineProperty(event,'timeStamp',{value:stamp})
      field.dispatchEvent(Object.assign(event,{
        clientX:x,clientY:y,pointerType,pointerId:1,button:0,isPrimary:true,
      }))
    }
    const slot=id=>time.hand.views.get(id).pose
    const start=slot(6),target=time.points[4]
    send('down',start)
    time.advance(200)
    assert.ok(time.hand.previews.has(6))
    send('move',slot(3))
    stamp+=delay
    time.advance(delay)
    send('move',target)
    assert.equal(selected,6)
    assert.equal(time.hand.raised,6)
    time.advance(160)
    send('move',start)
    time.advance(200)
    assert.deepEqual(slot(6),start)
    send('up',start)
    send('down',start)
    send('move',target)
    send('cancel',target)
    send('up',target)
    assert.equal(hand.mana,10)
    send('down',start)
    send('move',slot(3))
    send('move',slot(4))
    assert.equal(selected,4)
    time.advance(200)
    assert.ok(time.hand.previews.has(4))
    send('up',slot(4))
    send('down',start)
    send('move',slot(3))
    stamp+=delay
    time.advance(delay)
    send('move',{x:start.x,y:slot(3).y-8})
    assert.equal(selected,6)
    send('move',target)
    send('up',target)
    send('up',target)
    assert.equal(confirmed,1)
    assert.equal(hand.mana,9)
    assert.equal(hand.cards.at(-1).id,5)
  })
}
