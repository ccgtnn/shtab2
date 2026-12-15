import test from 'node:test'
import assert from 'node:assert/strict'
import { handArea, slots, enlarged } from '../src/animation/handLayout.ts'
import { layoutDefaults } from '../src/scene/layout.ts'
import { Hand } from '../src/domain/cards.ts'
import { Timeline } from '../src/animation/timeline.ts'
import { Arena } from '../src/animation/arena.ts'
import { deathDefaults } from '../src/animation/death.ts'

for(const [w,h,phone] of [[320,410,true],[360,490,true],[390,686,true],[480,700,true],[1280,570,false]]){
  test('hand bounds and centred rows at '+w,()=>{
    const full=handArea(w,h,phone,10)
    for(let n=0;n<=10;n++){
      const area=handArea(w,h,phone,n)
      assert.equal(area.width,full.width)
      assert.equal(area.height,full.height)
      assert.equal(area.field,!phone||n>5?full.field:n?h-area.height-18:h)
      const row=slots(area,n)
      assert.equal(row.length,n)
      if(n)assert.equal(row.at(-1).y+area.height/2,h-9)
      const ys=new Set(row.map(p=>p.y))
      assert.equal(ys.size,Math.ceil(n/(phone?5:10)))
      for(const y of ys){
        const line=row.filter(p=>p.y===y)
        assert.equal(line[0].x+line.at(-1).x,w)
      }
      row.forEach(({x,y,width,height},i)=>{
        assert.ok(x>=width/2&&x+width/2<=w&&y-height/2>=area.field&&y+height/2<=h)
        for(const p of row.slice(0,i))assert.ok(Math.abs(x-p.x)>width||Math.abs(y-p.y)>height)
        const big=enlarged(area,x)
        assert.ok(big.x>=big.width/2&&big.x+big.width/2<=w)
        assert.ok(big.y>=big.height/2&&big.y+big.height/2<y-height/2)
      })
    }
  })
}

test('5→6→5, interrupted removal and redrawing duplicates use live poses and unique IDs',()=>{
  const arena=new Arena(2), time=new Timeline(arena,deathDefaults)
  time.reset(360,400)
  const motion=time.hand
  const hand=new Hand()
  const card={kind:'spell',name:'Искра',cost:1,description:'Тест',art:'spark'}
  function sync(){
    const area=handArea(360,540,true,hand.cards.length)
    motion.sync(hand.cards,area)
    time.setFieldHeight(area.field)
  }
  for(let i=0;i<5;i++)hand.add(card)
  sync()
  time.advance(1500)
  const ids=hand.cards.map(c=>c.id)
  const first=()=>motion.views.get(ids[0]).pose
  const home=first()
  const hero=time.points[arena.ownHero]
  const height=time.height
  hand.add(card)
  sync()
  time.advance(163)
  const midway=first()
  assert.ok(midway.y<home.y)
  assert.ok(Math.abs(midway.y-time.height-home.y+height)<1e-8)
  const current=time.points[arena.ownHero]
  assert.ok(current.r<hero.r)
  hand.remove()
  sync()
  assert.deepEqual(first(),midway)
  assert.deepEqual(time.points[arena.ownHero],current)
  assert.deepEqual(hand.cards.map(c=>c.id),ids)
  time.advance(80)
  const returning=first()
  hand.remove(ids[2])
  hand.add(card)
  sync()
  assert.deepEqual(first(),returning)
  assert.ok(hand.cards.at(-1).id>ids[4]+1)
  arena.paused=true
  time.advance(1000)
  assert.deepEqual(first(),returning)
  arena.paused=false
  time.advance(1000)
  assert.equal(motion.views.size,5)
  assert.equal(first().y,home.y)
  assert.deepEqual(time.points[arena.ownHero],hero)
  motion.inspect(ids[0],true)
  time.advance(110)
  assert.equal(motion.previews.size,0)
  time.advance(220)
  assert.ok(motion.previews.has(ids[0]))
  motion.inspect(ids[1])
  time.advance(60)
  motion.inspect(undefined)
  time.advance(500)
  assert.equal(motion.previews.size,0)
  assert.equal(time.active,false)
})

test('a portrait battle stays staggered above the hand on a short phone',()=>{
  const {field}=handArea(320,410,true)
  const timeline=new Timeline(new Arena(7),deathDefaults)
  timeline.resize(320,field,true)
  const line=timeline.points.slice(0,7)
  assert.equal(new Set(line.map(p=>p.y)).size,2)
  for(const p of timeline.points)assert.ok(p.y+p.r<=field)
})

test('rapid fill, clear, refill keeps IDs distinct and releases all outgoing views',()=>{
  const hand=new Hand(),area=handArea(390,680,true)
  const timeline=new Timeline(new Arena(2),deathDefaults)
  const motion=timeline.hand
  const card={kind:'spell',name:'Искра',description:'Тест',cost:1,art:'spark'}
  for(let i=0;i<12;i++)hand.add(card)
  assert.equal(hand.cards.length,10)
  motion.sync(hand.cards,area)
  timeline.advance(420)
  const before=[...motion.views.values()].map(v=>v.pose)
  while(hand.cards.length)hand.remove()
  motion.sync(hand.cards,area)
  for(const [id,v] of motion.views)assert.deepEqual(v.pose,before[id-1])
  for(let i=0;i<10;i++)hand.add(card)
  motion.sync(hand.cards,area)
  timeline.advance(1500)
  assert.equal(motion.views.size,10)
  slots(area,10).forEach(({x,y},i)=>assert.equal(motion.hit(x,y),hand.cards[i].id))
  assert.equal(timeline.active,false)
})

test('edge preview remains inside the resized viewport throughout the transition',()=>{
  const time=new Timeline(new Arena(2),deathDefaults)
  const motion=time.hand,hand=new Hand()
  for(let i=0;i<10;i++)hand.add({kind:'spell',name:'Искра',description:'Тест',cost:1,art:'spark'})
  motion.sync(hand.cards,handArea(1280,740,false))
  time.advance(1300)
  motion.inspect(10)
  time.advance(300)
  motion.sync(hand.cards,handArea(320,410,true))
  for(let i=0;i<16;i++){
    const {x,y,width,height}=motion.previews.get(10).pose
    assert.ok(x>=width/2&&x+width/2<=320&&y>=height/2&&y+height/2<=410)
    time.advance(16)
  }
})

test('mobile field reflows over 300 ms, tracking the hero during a live attack',()=>{
  const arena=new Arena(2),time=new Timeline(arena,deathDefaults)
  const height=n=>handArea(390,660,true,n).field
  const {baseHeight}=handArea(390,660,true,5)
  time.resize(390,height(5),true,{...layoutDefaults,baseHeight})
  const hero=arena.enemyHero
  const start=time.points[hero]
  arena.attack(0,hero)
  const hit=arena.tracks[0]
  time.setFieldHeight(height(6))
  time.advance(150)
  assert.ok(Math.abs(time.height-(height(5)+height(6))/2)<1e-8)
  time.advance(hit.times.contact-150)
  const {a,b,m}=time.sample(hit)
  assert.equal(b.r,time.points[hero].r*140.5/160)
  assert.ok(Math.abs(Math.hypot(m.attacker.x-b.x,m.attacker.y-b.y)-a.r-b.r)<1e-6)
  time.advance(300-hit.times.contact)
  assert.equal(time.height,height(6))
  assert.ok(time.points[hero].r<start.r)
  time.setFieldHeight(height(5))
  time.advance(300)
  assert.deepEqual(time.points[hero],start)
  time.setFieldHeight(height(0))
  time.advance(300)
  assert.equal(time.height,660)
  assert.ok(time.points[hero].r>start.r)
  assert.equal(time.targetAt(time.points[hero]),hero)
})

test('freed rows expand mobile portraits and row distances without scaling cards or desktop',()=>{
  const time=new Timeline(new Arena(2),deathDefaults)
  const area=n=>handArea(390,740,true,n)
  const full=area(10)
  time.resize(390,full.field,true,{...layoutDefaults,baseHeight:full.baseHeight})
  const previous=()=>[time.points[0].r,time.points[4].r,time.points[0].y-time.points[2].y]
  for(const n of [5,0]){
    const before=previous()
    time.setFieldHeight(area(n).field)
    time.advance(300)
    previous().forEach((value,i)=>assert.ok(value>before[i]))
  }
  assert.equal(handArea(1280,720,false,0).baseHeight,undefined)
})
