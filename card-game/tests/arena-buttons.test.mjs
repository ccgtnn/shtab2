import assert from 'node:assert/strict'
import test from 'node:test'
import {touchButton} from '../src/arena/touchButton.ts'

test('arena button · one tap after a flick, no drag, multi-touch or cancelled activation',()=>{
  const button=new EventTarget()
  let clicks=0
  button.click=()=>clicks++
  button.getBoundingClientRect=()=>({left:0,right:40,top:0,bottom:40})
  touchButton(button)
  function send(type,x=24,count=1){
    const e=new Event(type,{cancelable:true})
    const point={clientX:x,clientY:22,identifier:7}
    e.changedTouches=[point]
    e.touches=type==='touchend'?[]:Array(count).fill(point)
    button.dispatchEvent(e)
    return e.defaultPrevented
  }
  send('touchstart')
  assert.ok(send('touchend'))
  assert.equal(clicks,1)
  send('touchstart');send('touchmove',50);send('touchend')
  send('touchstart');send('touchcancel');send('touchend')
  send('touchstart',24,2);send('touchend')
  send('touchstart',39);send('touchend',42)
  assert.equal(clicks,1)
})

import {BattleHistory} from '../src/arena/history.ts'
test('history · newest turns first, events in play order inside each turn',()=>{
  const history=new BattleHistory()
  history.turn(1,0,'card',0)
  history.step('A')
  history.step('B')
  history.turn(2,1,'card',0)
  history.step('C')
  assert.deepEqual(history.sections().map(s=>s.lines),[['C'],['A','B']])
  assert.match(history.sections()[0].title,/Ход 2/)
  history.clear()
  assert.deepEqual(history.sections(),[])
})
