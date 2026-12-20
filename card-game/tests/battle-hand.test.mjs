import test from 'node:test'
import assert from 'node:assert/strict'
import {HandMotion} from '../src/animation/hand.ts'
import {handInput} from '../src/handInput.ts'
import {board,read} from '../src/arena/layout.ts'

function setup(w,h){
  const b=board(w,h,read(null,w<h?'phone':'desktop'))
  const hand=new HandMotion()
  const cards=b.cards.map((_,i)=>({id:i+1,card:{}}))
  hand.place(cards,b.hand,b.cards)
  return {b,hand,cards}
}
test('arena hand hits measured slots and returns without consuming a card',()=>{
  for(const [w,h] of [[320,568],[390,844],[1280,720]]){
    const {hand,b}=setup(w,h)
    for(const [i,p] of b.cards.entries()){
      assert.equal(hand.hit(p.x,p.y),i+1)
      hand.dragTo(i+1,120,200)
      assert.equal(hand.hit(120,200),i+1)
      hand.returnToSlot(i+1)
      hand.advance(90)
      assert.ok(hand.views.get(i+1).pose.y<p.y)
      hand.advance(90)
      assert.deepEqual(hand.views.get(i+1).pose,{...p,alpha:1})
    }
    assert.equal(hand.views.size,10)
  }
})
test('right preview lasts exactly while the button is held',t=>{
  const {hand,b}=setup(1280,720)
  globalThis.window=new EventTarget()
  t.after(()=>{delete globalThis.window})
  const field=Object.assign(new EventTarget(),{setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0})})
  handInput(field,hand,()=>b.hand.field,{select:assert.fail,aim:assert.fail,end:assert.fail})
  const {x,y}=b.cards[9]
  function send(name){
    field.dispatchEvent(Object.assign(new Event(name),{pointerType:'mouse',pointerId:1,isPrimary:true,button:2,clientX:x,clientY:y}))
  }
  send('pointerdown')
  assert.ok(hand.pinned)
  assert.ok(hand.previews.get(10).pose.x<x)
  send('pointerup')
  assert.equal(hand.pinned,false)
  send('pointerdown')
  window.dispatchEvent(Object.assign(new Event('mouseup'),{button:2}))
  assert.equal(hand.previews.size,0)
  assert.equal(hand.pinned,false)
})
test('relayout clears pending hold and floating pose',()=>{
  const {hand,b,cards}=setup(390,844)
  hand.inspect(6,true)
  hand.dragTo(6,90,280)
  hand.place(cards,b.hand,b.cards)
  hand.advance(500)
  assert.equal(hand.previews.size,0)
  assert.equal(hand.hit(b.cards[5].x,b.cards[5].y),6)
})

test('deal 872450 gives each copy its own surface, stable across reflows and handoffs',async()=>{
  const {discoveryCatalog}=await import('../src/arena/discovery.ts')
  const {releaseDecks,shuffleSource}=await import('../src/release/duelDecks.ts')
  const {Duel}=await import('../src/domain/duel.ts')
  const {instanceSurfaces}=await import('../src/arena/instanceSurfaces.ts')
  const decks=releaseDecks(discoveryCatalog({}))
  const cards=id=>decks.find(d=>d.id===id).cards
  const duel=new Duel([cards('mammoths'),cards('ice')],shuffleSource('872450'),()=>0)
  const hand=duel.rival.hand
  duel.rival.draw()
  const items=hand.cards
  assert.equal(items.length,5)
  assert.equal(items[2].card,items[4].card)
  const surface=instanceSurfaces(card=>({card}))
  const views=items.map(surface)
  assert.equal(new Set(views).size,5)
  assert.equal(views[2].card,items[2].card)
  assert.notEqual(surface(duel.active.hand.cards[0]),views[0])
  hand.remove(items[2].id)
  assert.equal(surface(hand.cards[3]),views[4])
})

for(const type of ['mouse','touch'])test(type+' grabs immediately, follows across slots and cancels without playing',t=>{
  const {hand,b}=setup(390,844)
  globalThis.window=new EventTarget()
  t.after(()=>{delete globalThis.window})
  const field=Object.assign(new EventTarget(),{setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0})})
  const events=[]
  handInput(field,hand,()=>b.hand.field,{
    select:id=>events.push('select'+id),carry:id=>events.push('carry'+id),
    aim:id=>{events.push('aim'+id);return true},end:e=>events.push(e?'play':'cancel')
  })
  function send(name,{x,y}){
    field.dispatchEvent(Object.assign(new Event(name),{pointerType:type,pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y}))
  }
  const [a,c]=b.cards,over={x:c.x,y:b.hand.field-10}
  send('pointerdown',a)
  assert.deepEqual(events,['select1','carry1'])
  send('pointermove',c)
  hand.advance(300)
  assert.equal(hand.inspected,undefined)
  send('pointerup',c)
  assert.deepEqual(events.slice(-2),['carry1','cancel'])
  send('pointerdown',a)
  send('pointermove',over)
  send('pointermove',c)
  send('pointercancel',c)
  assert.deepEqual(events.slice(-4),['aim1','cancel','carry1','cancel'])
  send('pointerdown',a)
  send('pointerup',over)
  assert.deepEqual(events.slice(-2),['aim1','play'])
  if(type==='touch'){
    send('pointerdown',a)
    hand.advance(200)
    assert.equal(hand.inspected,1)
    send('pointermove',c)
    assert.equal(hand.inspected,2)
    send('pointerup',c)
    assert.equal(hand.inspected,undefined)
  }
})
