import test from 'node:test'
import assert from 'node:assert/strict'
import {marks,places} from '../src/scene/creature/marks.ts'
import {editor} from '../src/creatures/editor.ts'
import {defaults,loadProfile} from '../src/creatures/settings.ts'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {sections} from '../src/creatures/sections.ts'

for(const key of marks)test(key+' has its own settings, comparison and selected creature',()=>{
  const p=loadProfile('{"settings":{"hp":12}}')
  const e=editor(p,'desktop')
  assert.equal(e.current[key],false)
  e.select(7)
  e.toggle(key)
  assert.ok(e.current[key])
  const choices=comparison(key,e.current,false)
  assert.equal(choices.length,3)
  const patch=selection(key,choices[1].s)
  assert.deepEqual(patch,{[key+'Style']:'B'})
  e.write(patch)
  assert.deepEqual(loadProfile(JSON.stringify(p)),p)
  e.select(0)
  assert.ok(!e.current[key])
  e.select()
  e.toggle(key,true)
  assert.ok(e.bulk[key]&&!e.mixed(key))
  e.resetGroup(sections[key].keys,true)
  assert.equal(e.bulk[key],defaults()[key])
})
test('all mark combinations stay separated and inside the reserved area',()=>{
 for(const shape of ['circle','oval','card'])for(let mask=0;mask<2**marks.length;mask++){
  const s={...defaults(),shape,ratio:62}
  marks.forEach((key,i)=>{s[key]=!!(mask&(1<<i));s[key+'Size']=140})
  const row=places(s)
  assert.equal(row.length,marks.filter(key=>s[key]).length)
  row.forEach(({x,y,r},i)=>{
    assert.ok(Math.abs(y)+r<=170)
    if(i)assert.ok(Math.hypot(x-row[i-1].x,y-row[i-1].y)>=r+row[i-1].r)
  })
 }
})

import {layout,extent} from '../src/scene/creature/geometry.ts'
import {choices} from '../src/creatures/settings.ts'

test('lower marks leave the stat discs clear at all shapes and stat sizes',()=>{
  for(const shape of ['circle','card','oval'])for(const style of ['A','B','C'])
  for(const icons of [55,93,140])for(const shift of [-15,0,25]){
    const s={...defaults(),shape,style,icons,ratio:62,poison:true,rattle:true,rebirth:true,lifesteal:true}
    for(const k of marks){s[k+'Y']=shift;s[k+'Size']=140}
    for(const {x,y,r} of places(s)){
      assert.ok(y>0&&y+r<=extent(s))
      for(const b of layout(s))assert.ok(Math.hypot(x-b.x,y-b.y)>=r+Math.max(b.w,b.h))
    }
  }
})
test('icon, colour and mount survive a round trip independently for each ability',()=>{
 const e=editor(loadProfile(null),'desktop')
 for(const key of marks){
   assert.ok(Object.keys(choices[key+'Icon']).length>=3)
   assert.ok(Object.keys(choices[key+'Color']).length>=6)
   e.write({[key+'Icon']:'C',[key+'Color']:'ruby',[key+'Style']:'B'})
 }
 assert.deepEqual(loadProfile(JSON.stringify(e.data)),e.data)
 e.resetGroup(sections.poison.keys)
 assert.equal(e.current.poisonIcon,'B')
 assert.equal(e.current.rattleColor,'ruby')
 assert.equal(e.current.rebirthIcon,'C')
 assert.equal(e.current.rattleStyle,'B')
})
