import test from 'node:test'
import assert from 'node:assert/strict'
import {board,read,device} from '../src/arena/layout.ts'
test('independent arena layouts validate saved preferences',()=>{
  assert.equal(device(390,844),'phone')
  assert.equal(device(1280,720),'desktop')
  assert.deepEqual(read('{'),read(null))
  assert.equal(read('{"kind":"X","ally":90}').ally,7)
  assert.equal(read('{"kind":"X"}').kind,'C')
})
test('hero and hand clear all units in both formations',()=>{
 for(const [w,h] of [[320,568],[390,844],[430,932],[768,1024],[1280,720],[844,390],[1920,1080]])
 for(const kind of ['A','B','C'])for(const n of [0,1,2,3,4,5,6,7])for(const hand of [0,5,10]){
  const b=board(w,h,{...read(null,device(w,h)),kind,hand,ally:n,foe:n})
  assert.equal(b.cards.length,hand)
  for(const card of b.cards)assert.ok(card.x>=card.width/2-1&&card.x+card.width/2<=w+1&&card.y+card.height/2<=h+1)
  for(const side of b.sides){
    assert.equal(side.row.length,n)
    if(n)assert.equal(new Set(side.row.map(p=>p.y)).size,w<h&&n===7?2:1)
    for(const [i,p] of side.row.entries()){
      assert.ok(p.x>=p.r&&p.x+p.r<=w)
      assert.ok(Math.abs(p.y-side.y)>=p.r+b.hero-1)
      assert.ok(Math.abs(p.y-b.mid)>=p.r-1)
      for(const q of side.row.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=p.r+q.r-1)
    }
  }
 }
})
test('empty and full hands keep playable slots clear at both slider limits',()=>{
 for(const [w,h] of [[320,568],[390,844],[1280,720],[844,390],[1024,768],[1920,1080]]){
  for(const kind of ['A','B','C'])for(const unit of [70,125])for(const hero of [70,120])for(const gap of [65,130]){
    const b=board(w,h,{...read(null,device(w,h)),kind,hand:10,cards:115,foe:7,ally:6,hero,unit,gap})
    assert.ok(b.sides[1].y+b.hero<b.cards[0].y-b.cards[0].height/2)
    for(const s of b.sides)for(const p of s.row){
      assert.ok(p.r>0&&p.x>=p.r&&p.x<=w-p.r)
      assert.ok(Math.abs(p.y-s.y)>=p.r+b.hero-1)
    }
  }
 }
})
test('all phone layouts keep five slots per line and respond to every unit slider step',()=>{
 for(const [w,h] of [[320,568],[390,844],[430,932]])for(const kind of ['A','B','C']){
   const config={...read(null,'phone'),kind}
   for(let hand=1;hand<=10;hand++){
     const {cards}=board(w,h,{...config,hand})
     assert.equal(new Set(cards.map(p=>p.y)).size,Math.ceil(hand/5))
     if(hand>5)assert.ok(cards[4].y<cards[5].y)
   }
   let prev=0
   for(let unit=50;unit<=125;unit++){
     const r=board(w,h,{...config,unit,foe:7,ally:7,hand:10}).sides[1].row[0].r
     assert.ok(r>prev);prev=r
   }
 }
})
test('phone profile migrates old settings and keeps tightly staggered units apart',()=>{
 const s=read('{"hero":87,"unit":125,"zig":65,"pitch":60}', 'phone')
 assert.equal(s.hero,87)
 assert.equal(s.hand,10)
 assert.equal(read(null,'desktop').unit,125)
 for(const side of board(390,844,s).sides)for(const [i,a] of side.row.entries()){
   for(const b of side.row.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r-1e-6)
 }
})
test('shared unit size survives independent summons, losses and hand changes',()=>{
 for(const [w,h] of [[320,568],[390,844],[1280,720],[844,390]])
 for(const kind of ['A','B','C'])for(const center of [0,8]){
   const config={...read(null,device(w,h)),kind,center}
   const r=board(w,h,{...config,ally:7,hand:10}).sides[1].row[0].r
   for(let ally=0;ally<=7;ally++)for(let foe=0;foe<=7;foe++)for(const hand of [0,5,6,10]){
     for(const side of board(w,h,{...config,ally,foe,hand}).sides){
       for(const p of side.row)assert.equal(p.r,r)
     }
   }
 }
})
test('desktop ignores saved phone stagger and keeps both full rows in one line',()=>{
 for(const [w,h] of [[844,390],[1024,768],[1280,720],[1920,1080]])for(const kind of ['A','B','C']){
  const config={...read(null),kind,ally:7,foe:7,unit:125,hand:10}
  const b=board(w,h,{...config,zig:65})
  assert.deepEqual(b.sides,board(w,h,{...config,zig:150}).sides)
  for(const side of b.sides){
   assert.equal(side.row.length,7)
   assert.equal(new Set(side.row.map(p=>p.y)).size,1)
   for(const [i,p] of side.row.entries()){
    assert.ok(p.x-p.r>=b.rail&&p.x+p.r<=w-b.rail)
    if(i)assert.ok(p.x-side.row[i-1].x>=p.r*2-1e-6)
   }
  }
 }
})

test('last card leaves one empty row without moving the battlefield',()=>{
  for(const [w,h] of [[320,568],[390,844],[1280,720],[1920,1080]])for(const kind of ['A','B','C']){
    const settings={...read(null,device(w,h)),kind,ally:7,foe:7}
    const empty=board(w,h,{...settings,hand:0}),one=board(w,h,{...settings,hand:1})
    assert.deepEqual(empty.cards,[])
    for(const key of ['hand','mid','hero','sides'])assert.deepEqual(empty[key],one[key])
  }
})

test('desktop hand uses available width without resizing on draw',()=>{
  for(const [w,h,min] of [[1366,768,107],[1920,1080,140]]){
    const sizes=[1,4,10].map(hand=>board(w,h,{...read(null),hand}).hand.width)
    assert.ok(sizes[0]>=min)
    assert.equal(new Set(sizes).size,1)
  }
})
