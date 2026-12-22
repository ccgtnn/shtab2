import test from 'node:test'
import assert from 'node:assert/strict'
import {recentPlays,railLayout} from '../src/arena/recentPlays.ts'
import {board,read} from '../src/arena/layout.ts'

test('last eight cards are newest first, keep repeats and mask secrets until revealed',()=>{
  const entries=Array.from({length:11},(_,i)=>({owner:i%2,card:{name:String(i)}}))
  entries[8].card=entries[10].card
  entries[9].hidden=true
  const list=recentPlays(entries,0)
  assert.deepEqual(list.map(x=>x.card?.name),['10',undefined,'10','7','6','5','4','3'])
  assert.deepEqual(list[1],{first:false,card:undefined})
  delete entries[9].hidden
  assert.equal(recentPlays(entries,0)[1].card.name,'9')
  assert.equal(entries[0].card.name,'0')
  assert.deepEqual(recentPlays([],1),[])
})

test('eight thumbnails clear emblem, history button and hand, with dialog only on phone',()=>{
  for(const [w,h] of [[390,844],[1366,768],[1920,1080]]){
    const b=board(w,h,read(null,w<h?'phone':'desktop'))
    const slots=railLayout(b,false)
    assert.equal(slots.length,b.phone?0:8)
    let last=114
    for(const {x,y,size} of slots){
      assert.ok(x-size/2>0&&x+size/2<b.rail)
      assert.ok(y-size/2>=last&&y+size/2<b.hand.field)
      assert.ok(Math.abs(y-b.mid)>size/2+26)
      last=y+size/2
    }
  }
})
