import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,restore,fields} from '../src/heroes/settings.ts'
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
  for(const ax of [-12,12])for(const ay of [-12,12]){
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
    for(const n of [min,max])assert.equal(restore({[key]:n})[key],n)
    for(const n of [min-1,max+1,min+.5])assert.equal(restore({[key]:n})[key],defaults[key])
  }
  assert.deepEqual(restore({variant:'Z',face:'other',ally:1}),defaults)
})
