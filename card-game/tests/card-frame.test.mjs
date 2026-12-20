import test from 'node:test'
import assert from 'node:assert/strict'
import {sigils,gems} from '../src/shared/cardSymbols.ts'
import {factionNames,rarities,tint} from '../src/domain/factions.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {boxes} from '../src/workshop/layout.ts'
import {crestBox} from '../src/workshop/cardFrame.ts'
import {cardColor,goldFrame} from '../src/workshop/cardArt.ts'

test('Фракции и нейтральные карты различаются по силуэту',()=>{
  assert.deepEqual(Object.keys(sigils).sort(),Object.keys(factionNames).sort())
  assert.equal(new Set(Object.values(sigils)).size,10)
  for(const card of discoveryCatalog({})){
    assert.ok(sigils[card.faction])
    assert.ok(gems[card.rarity])
  }
})
test('Четыре огранки используют разные силуэты и цвета',()=>{
  assert.deepEqual(Object.keys(gems).sort(),Object.keys(rarities).sort())
  for(const field of ['color','points'])assert.equal(new Set(Object.values(gems).map(g=>g[field])).size,4)
  for(const {vertices} of Object.values(gems)){
    assert.ok(vertices.length>=4)
    for(const [x,y] of vertices)assert.ok(x>=0&&x<=32&&y>=0&&y<=32)
  }
})
test('Эмблема не заходит на легендарную корону и броню',()=>{
  for(const armor of [false,true]){
    const {x,y,w,h}=crestBox(armor)
    assert.ok(x>boxes.legend[0]+boxes.legend[2]&&x+w<300)
    assert.ok(y>=0&&y+h<120)
    if(armor)assert.ok(y>18+38)
  }
})
test('Ручная окраска сохраняет редкость и принадлежность',()=>{
  const card=discoveryCatalog({})[0]
  const custom={...card,profile:{...card.profile,manualColor:true,color:'Бирюзовый',gold:true}}
  assert.equal(cardColor(card),tint(card))
  assert.equal(cardColor(custom),'#48e1de')
  assert.equal(custom.rarity,card.rarity)
  assert.equal(sigils[custom.faction],sigils[card.faction])
})

test('Золото при просмотре существа без карты в руке определяется по самой карте',()=>{
  const card={kind:'creature',rarity:'common'}
  assert.equal(goldFrame(card),false)
  assert.equal(goldFrame({...card,legend:true}),true)
  assert.equal(goldFrame({...card,rarity:'legendary',profile:{gold:false}}),true)
  assert.equal(goldFrame({...card,profile:{gold:true}}),true)
  assert.equal(goldFrame({...card,kind:'spell',legend:true}),false)
})
