import test from 'node:test'
import {handInput} from '../src/handInput.ts'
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

for(const [kind,cost,contact] of [['spark',1,34],['fireball',3,530],['judgment',5,505]]){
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
    assert.equal(time.hand.previews.has(6),pointerType==='touch')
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
    assert.equal(selected,pointerType==='touch'?4:6)
    time.advance(200)
    assert.equal(time.hand.previews.has(4),pointerType==='touch')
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

function controls(t,pointerType){
  globalThis.window=new EventTarget()
  t.after(()=>{delete globalThis.window})
  const {time,hand}=setup()
  const motion=time.hand
  const field=Object.assign(new EventTarget(),{
    getBoundingClientRect:()=>({left:12,top:8}),setPointerCapture(){},
  })
  const actions=[]
  handInput(field,motion,()=>time.height,{
    select:id=>actions.push(['select',id]),
    aim(id){actions.push(['aim',id]);return true},
    end:e=>actions.push(['end',!!e]),
  })
  function send(type,{x,y},button=0){
    const event=new Event(type,{cancelable:true})
    field.dispatchEvent(Object.assign(event,{clientX:x+12,clientY:y+8,
      pointerType,pointerId:1,button,buttons:0,isPrimary:true}))
    return event.defaultPrevented
  }
  return {time,hand,motion,actions,send,slot:id=>motion.views.get(id).pose}
}

test('mouse hover, right-button hold, local menus and dismissal',t=>{
  const {time,hand,motion,actions,send,slot}=controls(t,'mouse')
  const area=handArea(1200,700,false,6)
  time.resize(area.w,area.field,false)
  motion.sync(hand.cards,area)
  time.advance(1000)
  const empty={x:4,y:5}
  send('pointermove',slot(1))
  assert.equal(motion.hovered,1)
  assert.equal(motion.previews.size,0)
  assert.equal(send('contextmenu',empty,2),false)
  for(const [i,id] of [1,6,1,1,1].entries()){
    const source=slot(id)
    send('pointerdown',source,2)
    assert.equal(send('contextmenu',source,2),true)
    time.advance(300)
    const p=motion.previews.get(id).pose
    assert.ok(id===1?p.x-p.width/2>source.x:p.x+p.width/2<source.x)
    assert.ok(p.y+p.height/2<source.y && p.y>=p.height/2)
    send('pointermove',empty)
    send('pointerleave',empty)
    assert.equal(send('contextmenu',p,2),true)
    time.advance(300)
    assert.deepEqual(motion.previews.get(id).pose,p)
    if(id===6)window.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}))
    else if(i===0)send('pointerup',empty,2)
    else if(i===2)send('lostpointercapture',empty)
    else if(i===3)window.dispatchEvent(Object.assign(new Event('mouseup'),{button:2}))
    else send('pointercancel',source)
    assert.equal(motion.pinned,false)
    time.advance(300)
    assert.equal(motion.previews.size,0)
    assert.equal(time.height,area.field)
    assert.deepEqual(actions,[])
  }
})

test('touch slides after hold, closes on release and casts even with no move sample',t=>{
  const {time,motion,send,slot,actions}=controls(t,'touch')
  send('pointerdown',slot(1))
  time.advance(400)
  send('pointermove',slot(2))
  time.advance(400)
  assert.deepEqual([...motion.previews.keys()],[2])
  send('pointerup',slot(2))
  time.advance(200)
  assert.equal(motion.previews.size,0)
  send('pointerdown',slot(6))
  send('pointerup',time.points[4])
  assert.deepEqual(actions.slice(-2),[['aim',6],['end',true]])
})

test('pinned card stays within the resized field and closes when removed',t=>{
  const {time,hand,motion,send,slot}=controls(t,'mouse')
  send('pointerdown',slot(5),2)
  for(const [w,h] of [[1280,720],[320,410],[480,280]]){
    motion.sync(hand.cards,handArea(w,h,false,6))
    const {x,y,width,height}=motion.previews.get(5).pose
    assert.ok(x>=width/2&&x+width/2<=w&&y>=height/2&&y+height/2<=h)
  }
  hand.remove(5)
  motion.sync(hand.cards,handArea(480,280,false,5))
  assert.equal(motion.pinned,false)
  assert.equal(motion.previews.size,0)
})

test('1280×720 mouse drag keeps Fireball when the diagonal crosses Steel Guard',t=>{
  const {time,hand,motion,actions,send,slot}=controls(t,'mouse')
  const spell={kind:'spell',spell:'fireball',name:'Огненный шар',cost:3,art:'core',description:''}
  const guard={kind:'creature',name:'Стальной страж',cost:4,attack:2,health:6,art:'12',description:''}
  while(hand.cards.length)hand.remove()
  for(const card of [guard,spell,guard,spell,guard,spell,guard,spell,guard])hand.add(card)
  const area=handArea(1280,720,false,9)
  time.resize(area.w,area.field,false)
  motion.sync(hand.cards,area)
  time.advance(1200)
  const id=hand.cards[1].id
  const start=slot(id),target={x:640,y:360}
  const crossing={x:start.x+(target.x-start.x)*.2,y:start.y+(target.y-start.y)*.2}
  assert.equal(motion.hit(crossing.x,crossing.y),hand.cards[2].id)
  send('pointerdown',start)
  send('pointermove',crossing)
  send('pointermove',target)
  send('pointerup',target)
  assert.deepEqual(actions,[['select',id],['aim',id],['end',true]])
})

test('meteor cannot spend a hand card on a hero',()=>{
  const {arena,hand,play}=setup('meteor',6)
  assert.equal(play(3,arena.enemyHero),false)
  assert.equal(hand.mana,10)
  assert.ok(play(3,arena.row(1)[1]))
  assert.equal(hand.mana,4)
})
