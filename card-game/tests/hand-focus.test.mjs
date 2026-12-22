import test from 'node:test'
import assert from 'node:assert/strict'
import {board,read} from '../src/arena/layout.ts'
import {unitBox} from '../src/arena/inspect.ts'
import {Match} from '../src/arena/match.ts'
import {handPreview,captionHeight} from '../src/animation/handLayout.ts'
import {previewLabel} from '../src/arena/handFocus.ts'

for(const [w,h] of [[320,568],[390,844],[430,932],[844,390],[1024,600],[1366,768]]){
  test('Увеличенная карта и подпись остаются над рукой '+w+'×'+h,()=>{
    for(const n of [1,5,6,10]){
      const b=board(w,h,{...read(null,w<h?'phone':'desktop'),hand:n})
      for(const p of b.cards){
        const anchor=w>=h?p:undefined
        const box=handPreview(b.hand,anchor)
        assert.ok(box.x-box.width/2>=7.99&&box.x+box.width/2<=w-7.99)
        assert.ok(box.y-box.height/2>=7.99)
        assert.ok(box.y+box.height/2+captionHeight<=b.hand.field-7.99)
        assert.ok(Math.abs(box.height/box.width-528/348)<1e-8)
        if(h>=760)assert.ok(box.width>=340)
        if(!anchor)assert.equal(box.x,w/2)
        else assert.ok(Math.abs(box.x-p.x)>=box.width/2+10)
      }
    }
  })
}

test('При скольжении виден только текущий выбор, после отпускания возвращается без подписи',()=>{
  const b=board(390,844,read(null,'phone'))
  const motion=new Match([]).motion
  const cards=b.cards.map((_,id)=>({id,card:{}}))
  motion.place(cards,b.hand,b.cards)
  motion.inspect(5,true)
  motion.advance(179)
  assert.equal(motion.inspected,undefined)
  motion.advance(260)
  assert.equal(motion.inspected,5)
  assert.equal(motion.previews.get(5).pose.x,195)
  motion.inspect(6)
  assert.equal(motion.inspected,6)
  motion.inspect()
  assert.equal(motion.inspected,undefined)
  motion.advance(200)
  assert.equal(motion.previews.size,0)
})
test('Подпись сохраняет отказ правил и учитывает текущую цену',()=>{
  assert.equal(previewLabel('',1,1),'Можно разыграть')
  assert.equal(previewLabel('Нет подходящих целей',1,2),'Нет подходящих целей')
  assert.equal(previewLabel('Недостаточно маны',1,4),'Недостаточно маны · 1 из 4')
})

test('ПКМ на отряде сохраняет видимость фишки и всей руки на ПК',()=>{
  for(const [w,h] of [[844,390],[768,768],[840,824],[940,510],[1366,768],[1920,1080]]){
    for(let n=1;n<=7;n++){
      const b=board(w,h,{...read(null),ally:n,foe:n})
      for(const side of b.sides)for(const p of side.row){
        const box=unitBox(b,p)
        assert.ok(box.y+box.height/2<=b.hand.field)
        assert.ok(Math.abs(box.x-p.x)>=p.r+box.width/2+11)
        if(h>=768)assert.ok(box.width>300)
      }
    }
  }
})
