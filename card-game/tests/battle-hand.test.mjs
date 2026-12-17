import test from 'node:test'
import assert from 'node:assert/strict'
import {HandMotion} from '../src/animation/hand.ts'
import {handInput} from '../src/handInput.ts'
import {board,read} from '../src/arena/layout.ts'

function setup(w,h){
  const b=board(w,h,read(null,w<h?'phone':'desktop'))
  const hand=new HandMotion()
  const cards=b.cards.map((_,i)=>({id:i+1}))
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
