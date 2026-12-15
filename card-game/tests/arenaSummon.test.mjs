import {handInput} from '../src/handInput.ts'
import {presets} from '../src/animation/presets.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Hand} from '../src/domain/cards.ts'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {handArea} from '../src/animation/handLayout.ts'
import {positions} from '../src/scene/layout.ts'

const card={kind:'creature',name:'Test',description:'',art:'02',cost:3,attack:6,health:2}
function setup(n,count=6,sample=card){
  const arena=new Arena(n),hand=new Hand(),time=new Timeline(arena,deathDefaults)
  const area=handArea(390,780,true,count)
  for(let i=0;i<count;i++)hand.add(sample)
  time.reset(area.w,area.field)
  time.hand.sync(hand.cards,area)
  time.advance(1200)
  const play=time.summon,id=hand.cards.at(-1).id
  const points=positions(area.w,area.field,n+1,0,true)
  const aim=i=>play.aim(hand,id,points[i],true,area)
  return {arena,hand,time,play,id,points,aim}
}
for(const [n,i] of [[0,0],[2,0],[2,1],[2,2],[6,3]]){
  test('insert '+n+' at '+i+' without renumbering or drawing',()=>{
    const {arena,hand,time,play,points,aim}=setup(n)
    const ids=arena.row(0),enemy=arena.row(1),heroes=[arena.enemyHero,arena.ownHero]
    assert.ok(aim(i))
    time.advance(300)
    assert.deepEqual(play.gap,points[i])
    ids.forEach((id,j)=>assert.deepEqual(time.points[id],points[j+(j>=i?1:0)]))
    assert.ok(play.drop(hand,points[i]))
    assert.ok(!play.drop(hand,points[i]))
    const unit=arena.row(0)[i]
    ids.splice(i,0,unit)
    assert.deepEqual(arena.row(0),ids)
    assert.deepEqual(arena.row(1),enemy)
    assert.deepEqual([arena.enemyHero,arena.ownHero],heroes)
    assert.equal(arena.count,n)
    assert.equal(hand.cards.length,5)
    assert.equal(hand.mana,7)
    assert.equal(arena.shown[unit],2)
    assert.ok(arena.spent.has(unit))
    assert.ok(!arena.attack(unit,arena.enemyHero))
    for(const size of [5,6]){
      if(size===6)hand.add(card)
      const area=handArea(390,780,true,size)
      time.hand.sync(hand.cards,area)
      time.setFieldHeight(area.field,true)
      time.advance(300)
      assert.deepEqual(time.points[unit],positions(390,area.field,n+1,0,true)[i])
      assert.deepEqual(play.arrival.unit.pose,time.points[unit])
    }
    time.advance(1000)
    assert.equal(play.arrival,undefined)
    if(n===6)assert.ok(!play.aim(hand,hand.cards[0].id,points[0],false,handArea(390,780,true,6)))
  })
}
test('cancel, invalid release, stale card, paused or insufficient mana cost nothing',()=>{
  for(const reason of ['cancel','outside','remove','pause','mana','full']){
    const {arena,hand,id,play,aim,points,time}=setup(2)
    aim(1)
    time.advance(200)
    if(reason==='cancel')play.cancel()
    if(reason==='remove')hand.remove(id)
    if(reason==='pause')arena.paused=true
    if(reason==='mana')hand.setMana(2)
    if(reason==='full')arena.reset(7)
    const before=[hand.mana,...hand.cards]
    assert.ok(!play.drop(hand,reason==='outside'?{x:-10,y:0}:points[1]))
    assert.deepEqual([hand.mana,...hand.cards],before)
    assert.equal(play.gap,undefined)
    assert.equal(play.drag,undefined)
  }
})
test('summon follows scaled game time and attacks with card stats next round',()=>{
  const {arena,hand,time,play,aim,points}=setup(0)
  play.variantFor=()=> 'D'
  aim(0)
  play.drop(hand,points[0])
  const [id]=arena.row(0)
  assert.equal(play.arrival.variant,'D')
  time.advance(100*.25)
  arena.paused=true
  time.advance(1000)
  assert.equal(play.arrival.elapsed,25)
  arena.paused=false
  time.advance(100*2)
  assert.equal(play.arrival.elapsed,225)
  time.advance(1200)
  arena.nextRound()
  assert.ok(arena.attack(id,arena.enemyHero))
  time.advance(1000)
  assert.equal(arena.shown[arena.enemyHero],24)
  assert.equal(arena.shown[id],2)
})
test('independent attacks retain targets through preview, insertion and casualty',()=>{
  const {arena,hand,time,play,aim,points}=setup(2)
  arena.reset(2,[0])
  arena.attack(0,2)
  aim(1)
  time.advance(80)
  play.drop(hand,points[1])
  assert.ok(arena.attack(1,3))
  const id=arena.row(0)[1]
  assert.deepEqual(time.advance(1200).map(h=>h.to),[2,3])
  assert.deepEqual(arena.row(0),[id,1])
  assert.equal(arena.shown[3],3)
  assert.equal(arena.shown[1],3)
  assert.equal(arena.shown[2],0)
  assert.equal(arena.shown[id],2)
})

for(const pointerType of ['mouse','touch']){
  test(pointerType+' capture loss cancels the gap and release uses the final position',t=>{
    globalThis.window=new EventTarget()
    t.after(()=>{delete globalThis.window})
    const {arena,time,play,hand,id,points}=setup(2)
    const area=handArea(390,780,true,6)
    const field=Object.assign(new EventTarget(),{
      getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){},
    })
    const point=e=>({x:e.clientX,y:e.clientY})
    handInput(field,time.hand,()=>time.height,{
      select(){},
      aim:(key,e)=>play.aim(hand,key,point(e),pointerType==='touch',area),
      end:e=>e?play.drop(hand,point(e)):play.cancel(),
    })
    function send(type,{x,y}){
      field.dispatchEvent(Object.assign(new Event(type),{
        clientX:x,clientY:y,pointerType,pointerId:1,button:0,isPrimary:true,
      }))
    }
    const home=time.hand.views.get(id).pose
    for(const reason of ['lostpointercapture','pointercancel']){
      send('pointerdown',home)
      send('pointermove',points[0])
      time.advance(180)
      assert.deepEqual(play.gap,points[0])
      send(reason,points[0])
      send('pointerup',points[0])
      time.advance(900)
      assert.equal(play.active,false)
      assert.equal(hand.mana,10)
      assert.equal(hand.cards.length,6)
      assert.deepEqual(time.points[0],positions(390,time.height,2,0,true)[0])
    }
    send('pointerdown',home)
    send('pointermove',points[0])
    send('pointerup',points[2])
    assert.equal(arena.row(0)[2],play.arriving)
    assert.equal(hand.mana,7)
  })
}

test('charged spell retains hero through insertion and resize, reset clears arrival',()=>{
  const {arena,time,play,hand,aim,points}=setup(2)
  const hero=arena.enemyHero
  assert.ok(time.startSpell('judgment',hero,1,presets.medium))
  aim(0)
  play.drop(hand,points[0])
  time.resize(1220,610,false)
  assert.equal(play.arrival.unit.pose,time.points[play.arriving])
  assert.deepEqual(time.advance(505).map(hit=>hit.to),[hero])
  assert.equal(arena.shown[hero],25)
  arena.reset()
  time.reset(1220,610)
  assert.equal(play.active,false)
  assert.deepEqual(arena.row(0),[0,1])
  assert.equal(time.points.length,6)
  assert.equal(hand.mana,7)
})

test('summoned casualty frees a slot and its ID is never reassigned',()=>{
  const {arena,time,play,hand,aim,points}=setup(6,6,{...card,health:1})
  aim(2)
  play.drop(hand,points[2])
  const id=play.arriving
  time.advance(900)
  for(const i of arena.row(0))arena.spent.add(i)
  arena.nextRound()
  assert.ok(arena.attack(id,7))
  time.advance(260)
  assert.ok(time.deaths.some(d=>d.id===id))
  assert.equal(arena.row(0).length,6)
  assert.ok(play.aim(hand,1,points[3],false,handArea(390,780,true,5)))
  assert.ok(play.drop(hand,points[3]))
  assert.ok(play.arriving>id)
  time.advance(1800)
  assert.ok(!time.active)
})
