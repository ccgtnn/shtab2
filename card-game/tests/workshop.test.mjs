import test from 'node:test'
import assert from 'node:assert/strict'
import { handArea } from '../src/animation/handLayout.ts'
import { boxes, gallery, miniSize, wrap } from '../src/workshop/layout.ts'

test('six unique designs, five mobile slots and room for protruding details',()=>{
  assert.equal(new Set(gallery.map(c=>c.kind+c.legend)).size,6)
  for(const [x,y,w,h] of Object.values(boxes)){
    assert.ok(x>=-24 && y>=-48 && x+w<=324 && y+h<=480)
  }
  assert.equal(boxes.legend[2],300*.62)
  for(let w=320;w<=480;w++){
    const {width,height}=miniSize(w,640)
    const slot=handArea(w,640,true,5)
    assert.ok(width<=slot.width+.001 && height<=slot.height+.001)
    assert.ok(width*5+4*slot.gap<=w)
  }
})
test('wraps Russian text without losing words',()=>{
  const words='Хранитель расколотого небосвода'
  assert.deepEqual(wrap(words,11,s=>s.length),words.split(' '))
})

import { drawCard } from '../src/workshop/render.ts'

test('hand and full cards show text, plain thumbnails keep only digits',()=>{
  const art={naturalWidth:512,naturalHeight:512}
  const wash={getContext:()=>({
    canvas:wash,drawImage(){},clearRect(){},fillRect(){},
    createLinearGradient:()=>({addColorStop(){}})
  })}
  const textures=new Proxy({},{get:(_,key)=>key})
  for(const design of gallery) for(const mini of [false,true,'hand']){
    const images=[],text=[]
    const ctx=new Proxy({
      canvas:{ownerDocument:{createElement:()=>wash}},
      drawImage:image=>images.push(image),
      fillText:s=>text.push(s),
      measureText:s=>({width:s.length*10}),
      createLinearGradient:()=>({addColorStop(){}}),
    },{get:(target,key)=>target[key]??(()=>{})})
    const creature=design.kind==='creature'
    drawCard(ctx,{...design,title:'Карта',description:'Текст',color:'#fff',cost:3,attack:2,health:5},
      art,textures,'pattern',mini)
    assert.deepEqual(images,[art,...mini?[wash]:[],design.legend?'gold':'silver',...creature?[]:['pattern'],
      ...design.legend?['legend']:[],'mana',...design.kind!=='spell'?['attack','health']:[]])
    assert.deepEqual(text.filter(s=>/^\d+$/.test(s)),design.kind!=='spell'?['3','2','5']:['3'])
    assert.equal(text.includes('КАРТА'),mini!==true)
    assert.equal(text.includes('Текст'),mini!==true)
  }
})
