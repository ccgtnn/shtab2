import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,loadProfile,profile,storageKey} from '../src/creatures/settings.ts'
import {field} from '../src/creatures/field.ts'
import {geometry,layout,extent} from '../src/scene/creature/geometry.ts'
import {fitInk,healthColor} from '../src/scene/statLayout.ts'
import {positions,badgeOffset} from '../src/scene/layout.ts'

test('arena pivot, independent silhouettes and compact lower corners',()=>{
  const s=defaults()
  assert.deepEqual(geometry({...s,frame:'A'}),{rx:136,ry:136,width:9,card:false})
  for(const frame of ['A','B','C','D']){
    for(const shape of ['oval','card']){
      assert.equal(geometry({...s,frame,shape,ratio:75}).rx,102)
    }
  }
  const [a,h,b]=layout({...s,attack:0})
  assert.equal(a.value,0)
  assert.equal(a.x,-h.x)
  assert.equal(a.y,h.y)
  assert.ok(b.y+b.h<h.y-h.h)
  assert.equal(layout({...s,armor:0}).length,2)
  const old=layout({...s,style:'A'})[1]
  assert.deepEqual({x:old.x,y:old.y},badgeOffset(1))
  assert.ok(old.w>h.w)
})

test('common translation and local adjustments, armor tracks health',()=>{
  const s=defaults()
  const before=layout(s)
  const after=layout({...s,x:7,y:-2,tx:8,ty:3,hx:2,hy:3,ax:1,ay:-3})
  assert.deepEqual(after.map((b,i)=>[b.x-before[i].x,b.y-before[i].y]),[[15,1],[9,1],[10,-2]])
})

test('ink stays centered for one to three digits, base alone controls health color',()=>{
  for(const digits of [1,2,3]){
    const right=digits*54
    const {x,y,scale}=fitInk({actualBoundingBoxLeft:2,actualBoundingBoxRight:right,
      actualBoundingBoxAscent:72,actualBoundingBoxDescent:4},60,36)
    assert.equal(x-2,-(x+right))
    assert.equal(y-72,-(y+4))
    assert.ok(scale*(right+2)<=60&&scale*76<=36)
  }
  for(const maxHP of [12,100]){
    const s={...defaults(),hp:10,maxHP}
    assert.deepEqual([11,10,9].map(baseHP=>healthColor(s.hp,baseHP)),['#ff5252','#ffffff','#62ff91'])
  }
})

test('profile persistence isolates device and slot, rejects invalid settings',()=>{
  assert.equal(profile(390,844),'phone')
  assert.equal(profile(1200,800),'desktop')
  assert.notEqual(storageKey('phone'),storageKey('desktop'))
  const p=loadProfile(JSON.stringify({settings:{hp:9999,shape:'bad'},edits:{1:{attack:0}},count:3}))
  assert.equal(p.settings.hp,999)
  assert.equal(p.settings.shape,'circle')
  const rows=field(375,812,p.count,p.settings,p.edits)
  assert.equal(rows.find(p=>p.id===1).s.attack,0)
  assert.notEqual(rows.find(p=>p.id===8).s.attack,0)
  assert.deepEqual(loadProfile('{').settings,defaults())
})

test('arena slots and badge bounds for 1–7 per side, including extreme offsets',()=>{
  for(const [w,h] of [[320,568],[390,844],[768,1024],[1040,768],[1920,1080]]){
    for(let n=1;n<=7;n++)for(const style of ['A','B','C']){
      const items=field(w,h,n,{...defaults(),style,size:145,icons:140,shield:140,x:45,ax:45,y:45},{})
      assert.deepEqual(items.slice(0,n).map(({x,y,r})=>({x,y,r})),positions(w,h,n,1,n===7))
      assert.equal(new Set(items.slice(n).map(p=>p.y)).size,n===7?2:1)
      for(const [i,p] of items.entries()){
        assert.equal(p.y<h/2,p.s.side==='enemy')
        const reach=extent(p.s)*p.scale
        assert.ok(reach<=p.r&&p.x>=reach&&p.x+reach<=w)
        for(const q of items.slice(i+1)){
          assert.ok(Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y))>reach+extent(q.s)*q.scale)
        }
      }
    }
  }
})

test('round badges draw zero attack and center ink independently of maxHP',async()=>{
  const {stats}=await import('../src/scene/creature/stats.ts')
  const ink=[]
  const c=new Proxy({
    measureText:()=>({actualBoundingBoxLeft:1,actualBoundingBoxRight:51,
      actualBoundingBoxAscent:74,actualBoundingBoxDescent:4}),
    fillText(text,x,y){ink.push([text,x,y,this.fillStyle])}
  },{get:(target,k)=>target[k]??(()=>{})})
  stats(c,{...defaults(),style:'A',attack:0,armor:0,hp:101,baseHP:99,maxHP:150})
  assert.deepEqual(ink,[['0',-25,35,'#fff'],['101',-25,35,'#62ff91']])
})
