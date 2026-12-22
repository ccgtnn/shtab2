import {manaBox} from '../src/arena/heroHud.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {board,read,device} from '../src/arena/layout.ts'
import {shelfRows,raisedY} from '../src/animation/handShelf.ts'
import {HandMotion} from '../src/animation/hand.ts'

test('each row straddles its own rim without crossing the field or adjacent row',()=>{
 for(const [w,h] of [[320,568],[390,844],[1366,768],[1920,1080]])for(let hand=0;hand<=10;hand++){
  const b=board(w,h,{...read(null,device(w,h)),hand})
  const rows=shelfRows(b.cards,w)
  assert.equal(rows.length,Math.ceil(hand/b.hand.columns))
  let bottom=b.hand.field
  for(const row of rows){
    const p=b.cards.find(c=>c.y===row.y)
    const top=raisedY(p)-p.height/2
    assert.ok(top>=bottom-1e-6&&top<row.rim&&row.rim<p.y-p.height/2)
    assert.ok(row.left>=0&&row.right<=w)
    bottom=p.y+p.height/2
    assert.ok(bottom<=h)
  }
 }
})
test('hit testing follows the moving card and a drag returns to its raised slot',()=>{
 const m=new HandMotion(),b=board(390,844,{...read(null,'phone'),hand:1})
 const p=b.cards[0],y=raisedY(p)
 m.place([{id:1}],b.hand,b.cards)
 m.moveSlot(1,y)
 m.advance(80)
 assert.ok(m.views.get(1).pose.y<p.y&&m.views.get(1).pose.y>y)
 m.advance(200)
 assert.equal(m.hit(p.x,y-p.height/2+1),1)
 assert.equal(m.hit(p.x,p.y+p.height/2-1),undefined)
 m.dragTo(1,80,300)
 m.returnToSlot(1)
 m.advance(200)
 assert.equal(m.views.get(1).pose.y,y)
})

test('mana panel clears the right end of the shelf for all desktop hand sizes',()=>{
 for(const [w,h] of [[1366,768],[1920,1080]])for(let hand=1;hand<=10;hand++){
  const b=board(w,h,{...read(null),hand})
  const [row]=shelfRows(b.cards,w)
  const mana=manaBox(b,b.sides[1])
  assert.ok(mana.x-mana.width/2>row.right||mana.y+mana.height/2<row.rim)
 }
})
