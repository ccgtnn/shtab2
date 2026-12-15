import {markers} from '../src/heroes/markers.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,desktop,restore,fields} from '../src/heroes/settings.ts'
import {badges,fitInk} from '../src/scene/statLayout.ts'

test('Hero stats hide zero attack and shield, keep health',()=>{
  assert.deepEqual(badges({...defaults,attack:0,armor:0}).map(b=>b.kind),['hp'])
})
test('Ink fits and stays centered for asymmetric glyphs',()=>{
  for(const value of [1,9,10,30,99,100]){
    const width=String(value).length*56
    const metrics={actualBoundingBoxLeft:-6,actualBoundingBoxRight:width+6,
      actualBoundingBoxAscent:73,actualBoundingBoxDescent:1}
    const {scale,x,y}=fitInk(metrics,60,52)
    assert.ok(width*scale<=60 && 74*scale<=52)
    assert.equal(x+width/2+6,0)
    assert.equal(y,36)
    assert.ok(badges({...defaults,armor:value}).find(b=>b.kind==='armor').w<=55)
  }
})
test('Extreme offsets keep stats separated, within preview and away from face',()=>{
  for(const x of [-14,14])for(const y of [-14,14])
  for(const ax of [-18,18])for(const ay of [-12,16]){
    const list=badges({...defaults,x,y,ax,ay,icons:120,shield:120,armor:100,attack:100,hp:100})
    for(const [i,b] of list.entries()){
      assert.ok(Math.abs(b.x)+b.w<=224 && Math.abs(b.y)+b.h<=224)
      assert.ok(Math.hypot(b.x,b.y)-Math.max(b.w,b.h)>60)
      for(const other of list.slice(i+1))
        assert.ok(Math.abs(b.x-other.x)>=b.w+other.w || Math.abs(b.y-other.y)>=b.h+other.h)
    }
  }
})
test('Profiles reject invalid keys, fractional and out-of-range values',()=>{
  for(const [key,,min,max] of fields){
    for(const n of [min,max])assert.equal(restore({required:30,[key]:n})[key],n)
    for(const n of [min-1,max+1,min+.5])assert.equal(restore({[key]:n})[key],defaults[key])
  }
  assert.deepEqual(restore({variant:'Z',face:'other',ally:1}),defaults)
})

test('Desktop preset fills missing values without replacing saved choices',()=>{
  assert.deepEqual(restore(null,desktop),{...defaults,attack:26,armor:26,digits:88,x:-10,y:-4,ay:12})
  assert.deepEqual(restore({...defaults,variant:'C'},desktop),{...defaults,variant:'C'})
  assert.equal(restore({progress:21,required:7}).progress,7)
  assert.equal(restore({quest:'yes'}).quest,false)
})
test('Shield follows health along the right rim',()=>{
  for(const armor of [1,9,10,30,99,100]){
    const [hp,,shield]=badges({...desktop,armor})
    const gap=hp.y-hp.h-shield.y-shield.h
    assert.ok(gap>=3 && gap<=8)
    assert.ok(shield.x>=hp.x && shield.x-hp.x<hp.w)
    assert.ok(shield.x-shield.w>=66)
  }
})
test('Center goes to the main quest, otherwise the first available marker',()=>{
  assert.deepEqual(markers(defaults),[])
  for(const [quest,secrets,mini,kind] of [
    [true,5,true,'quest'],[false,1,true,'secret'],[false,0,true,'mini'],[false,1,false,'secret'],
  ]){
    const first=markers({...desktop,quest,secrets,mini})[0]
    assert.equal(first.kind,kind)
    assert.equal(first.x,0)
    assert.equal(first.y,-144)
  }
})
test('Markers alternate left and right on the frame without crossing stats',()=>{
  for(let secrets=0;secrets<=5;secrets++)for(const quest of [true,false])for(const mini of [true,false])
  for(const ay of [-12,16])for(const ax of [-18,18])for(const x of [-14,14])for(const armor of [0,100]){
    const s={...desktop,secrets,quest,mini,ax,ay,x,y:-14,icons:120,shield:120,armor}
    const list=markers(s)
    assert.deepEqual(list.map(m=>m.kind),[
      ...(quest?['quest']:[]),...Array(secrets).fill('secret'),...(mini?['mini']:[]),
    ])
    for(const [i,m] of list.entries()){
      assert.ok(Math.abs(Math.hypot(m.x,m.y+8)-136)<1e-8)
      assert.equal(Math.sign(m.x),i===0?0:i%2?-1:1)
      if(i>1)assert.ok(Math.abs(m.x)>Math.abs(list[i-2].x))
      for(const n of list.slice(i+1))assert.ok(Math.hypot(m.x-n.x,m.y-n.y)>m.r+n.r)
      for(const b of badges(s)){
        assert.ok(Math.hypot(Math.max(0,Math.abs(m.x-b.x)-b.w),Math.max(0,Math.abs(m.y-b.y)-b.h))>m.r+2)
      }
    }
  }
})
