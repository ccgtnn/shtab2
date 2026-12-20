import test from 'node:test'
import assert from 'node:assert/strict'
import {cropping} from '../src/editor/cropping.ts'

test('Редактор ждёт пиксели, даже если уже известны размеры WebP, и игнорирует прежний выбор',async t=>{
  const before=globalThis.requestAnimationFrame
  t.after(()=>{if(before)globalThis.requestAnimationFrame=before;else delete globalThis.requestAnimationFrame})
  let frame
  globalThis.requestAnimationFrame=f=>{frame=f;return 1}
  const painted=[],target={setAttribute(){},replaceChildren:id=>painted.push(id)}
  const first=Promise.withResolvers(),second=Promise.withResolvers()
  const images=[first,second].map(p=>({complete:false,naturalWidth:512,naturalHeight:768,decode:()=>p.promise}))
  const art={style:{unit:{}},thumbnail:id=>images[id],surfaceFor:card=>({preview:()=>card.art})}
  const show=cropping(art,()=>target,()=>{})
  show({art:0});frame()
  assert.deepEqual(painted,[])
  show({art:1});frame()
  images[0].complete=true
  first.resolve()
  await first.promise
  assert.deepEqual(painted,[])
  images[1].complete=true
  second.resolve()
  await second.promise
  assert.deepEqual(painted,[1])
})
