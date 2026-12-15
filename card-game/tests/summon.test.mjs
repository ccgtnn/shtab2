import test from 'node:test'
import assert from 'node:assert/strict'
import {SummonTable,row,insertion,impact,progress,variants} from '../src/animation/summon.ts'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {handArea} from '../src/animation/handLayout.ts'

const deck=Array.from({length:6},(_,i)=>({kind:'creature',art:String(i),name:'Unit '+i,
  cost:2,attack:3,health:2,description:''}))
function setup(n=3){
  const table=new SummonTable(new Timeline(new Arena(0),deathDefaults),deck)
  table.resize(390,720,true)
  table.reset(n)
  table.advance(1200)
  const events=[]
  table.onSound=e=>events.push(e)
  const card=table.hand.cards[2]
  const home=table.motion.views.get(card.id).pose
  return {table,events,card,home,points:row(390,table.area.field,n+1,true)}
}

for(const [w,h,phone] of [[320,420,true],[360,540,true],[390,720,true],[480,850,true],[1280,660,false]]){
  test('all summon slots reachable and clear of hero at '+w,()=>{
    const {field}=handArea(w,h,phone,5)
    for(let count=0;count<7;count++){
      const slots=row(w,field,count+1,phone)
      assert.equal(new Set(slots.map(p=>p.y)).size,phone&&count===6?2:1)
      slots.forEach((p,i)=>{
        assert.equal(insertion(slots,p),i)
        assert.ok(p.r>0&&p.x-p.r>=0&&p.x+p.r<=w&&p.y-p.r>0&&p.y+p.r<field*.8)
        if(i)assert.ok(p.x>slots[i-1].x)
      })
    }
  })
}

test('hover opens a gap smoothly, touch lifts, sideways movement tilts and return cancels',()=>{
  const {table,card,home,events,points}=setup()
  const before=[...table.hand.cards]
  const left=table.units[0].pose.x
  assert.ok(table.begin(card.id,home,true))
  table.move(points[0],true)
  table.advance(36)
  assert.ok(table.units[0].pose.x>left&&table.units[0].pose.x<points[1].x)
  assert.ok(table.drag.angle<0)
  table.advance(300)
  assert.ok(table.drag.y<points[0].y)
  table.move(points[2],true)
  assert.equal(table.slot,2)
  table.move(home,true)
  assert.equal(table.slot,-1)
  assert.equal(table.drop(),false)
  table.advance(1000)
  assert.equal(table.floating,undefined)
  assert.deepEqual(table.hand.cards,before)
  assert.ok(Math.abs(table.units[0].pose.x-left)<.001)
  assert.deepEqual(events,['lift','shift','shift','cancel'])
})

for(const variant of ['A','B','C']){
  test(variant+' commits exactly once, times impact, replays without drawing a second card',()=>{
    const {table,card,home,events,points}=setup(6)
    table.variant=variant
    table.duration=750
    assert.ok(table.begin(card.id,home,false))
    table.move(points[4],false)
    table.advance(120)
    assert.ok(table.drop())
    assert.ok(!table.drop())
    assert.equal(table.units[4].card,card.card)
    assert.equal(table.hand.cards.length,5)
    assert.ok(!table.hand.cards.some(c=>c.id===card.id))
    const cards=[...table.hand.cards]
    table.advance(750*impact[variant]-1)
    assert.deepEqual(events,['lift','shift',variant])
    table.advance(1)
    assert.equal(events.at(-1),'impact')
    table.advance(750*(1-impact[variant])+1)
    assert.equal(table.arrival,undefined)
    assert.equal(table.units.length,7)
    assert.equal(table.begin(cards[0].id,home,false),false)
    table.duration=450
    table.replay()
    assert.equal(table.arrival.duration,450)
    table.advance(500)
    assert.equal(events.filter(e=>e==='impact').length,2)
    assert.equal(table.units.length,7)
    assert.deepEqual(table.hand.cards,cards)
  })
}

test('empty field, invalid drops, resize and reset clear stale gestures',()=>{
  const {table,card,home,points}=setup(0)
  assert.ok(table.begin(card.id,home,true))
  table.move({x:-1,y:points[0].y},true)
  assert.ok(!table.drop())
  assert.ok(table.begin(card.id,home,true))
  table.move(points[0],true)
  assert.ok(table.drop())
  table.resize(1024,600,false)
  table.advance(900)
  assert.equal(table.units.length,1)
  assert.ok(table.replayable)
  table.reset(7)
  assert.equal(table.replayable,false)
  assert.equal(table.units.length,7)
  table.reset(0)
  assert.ok(!table.begin(card.id,home,true))
})

for(const variant of variants){
  test(variant+' legendary intro, voice hook, phase cues and final frame',()=>{
    const {table,events,card,home,points}=setup()
    table.legendary=true
    table.duration=1120
    table.intro=380
    table.variant=variant
    const voices=[]
    table.onVoice=unit=>voices.push(unit)
    table.begin(card.id,home,false)
    table.move(points[1],false)
    table.drop()
    table.advance(379)
    assert.deepEqual(events,['lift','shift','intro'])
    assert.deepEqual(voices,[])
    table.advance(1)
    assert.deepEqual(voices,[card.card])
    assert.equal(events.at(-1),variant)
    assert.equal(progress(table.arrival),0)
    table.advance(1119)
    const extra=variant==='F'?['ignite']:variant==='M'?['strike']:[]
    assert.deepEqual(events.slice(4),[...extra,'impact'])
    assert.ok(progress(table.arrival)>.99)
    table.advance(1)
    assert.equal(table.arrival,undefined)
    assert.equal(table.units.length,4)
  })
}

test('sky freezes for exactly 50 ms inside the chosen main duration',()=>{
  const {table,card,home,points,events}=setup()
  table.variant='D'
  table.duration=1050
  table.begin(card.id,home,true)
  table.move(points[1],true)
  table.drop()
  table.advance(559)
  assert.equal(events.at(-1),'D')
  table.advance(1)
  assert.equal(events.at(-1),'impact')
  assert.equal(progress(table.arrival),impact.D)
  table.advance(50)
  assert.equal(progress(table.arrival),impact.D)
  table.advance(1)
  assert.ok(progress(table.arrival)>impact.D)
  table.advance(439)
  assert.equal(table.arrival,undefined)
  assert.equal(events.filter(e=>e==='impact').length,1)
})

test('auto replays select once per card, clamp legend times and reset stops replay',()=>{
  const {table,card,home,points}=setup()
  let rolls=0
  table.variantFor=unit=>{
    assert.equal(unit,card.card)
    return ++rolls===1?'E':'F'
  }
  table.legendary=table.auto=true
  table.duration=2000
  table.intro=450
  table.begin(card.id,home,false)
  table.move(points[1],false)
  table.drop()
  const hand=[...table.hand.cards]
  assert.equal(table.arrival.duration,1350)
  assert.equal(table.arrival.variant,'E')
  table.advance(1800)
  table.duration=450
  table.intro=300
  table.advance(599)
  assert.equal(table.arrival,undefined)
  table.advance(1)
  assert.equal(table.arrival.duration,900)
  assert.equal(table.arrival.variant,'F')
  assert.equal(rolls,2)
  assert.deepEqual(table.hand.cards,hand)
  table.reset(3)
  table.advance(4000)
  assert.equal(table.arrival,undefined)
  assert.equal(rolls,2)
})
