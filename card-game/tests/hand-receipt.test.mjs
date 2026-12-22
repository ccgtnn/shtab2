import test from 'node:test'
import assert from 'node:assert/strict'
import {Hand} from '../src/domain/cards.ts'
import {Player} from '../src/domain/duel.ts'
import {materialFrame} from '../src/animation/materialFrame.ts'
import {humanSlot} from '../src/arena/inspect.ts'

const card={kind:'creature',name:'Страж',health:2,attack:1,cost:1,art:'06'}
test('origin belongs to the instance, including exchange, search and top pick',()=>{
  const p=new Player(0,Array(10).fill(card),()=>.5,()=>0)
  const h=p.hand
  h.add(card)
  p.opening(2)
  h.add(card)
  p.chooseTop(2,1)
  p.draw({action:'draw',target:'search',kind:'any',amount:1,delta:-1},new Set())
  assert.deepEqual(h.cards.map(x=>h.fromDeck(x)),[false,true,false,true,true])
  const old=h.cards[0]
  assert.ok(p.exchange(old.id,()=>0))
  assert.ok(h.fromDeck(h.cards[0]))
  assert.equal(h.fromDeck(old),false)
  h.add(h.cards[0].card)
  assert.equal(h.fromDeck(h.cards.at(-1)),false)
  while(h.cards.length<10)h.add(card)
  assert.equal(p.draw(),'burn')
  assert.equal(h.fromDeck(h.cards.at(-1)),false)
})
test('materialisation stays at the slot even on the second row',()=>{
  const slot={x:300,y:764,width:75,height:96}
  for(const age of [-105,0,260,780]){
    const p=materialFrame(slot,age)
    assert.equal(p.x,slot.x)
    assert.equal(p.y,slot.y)
    assert.ok(p.alpha>=0&&p.alpha<=1)
  }
  assert.equal(materialFrame(slot,-1).alpha,0)
  assert.equal(materialFrame(slot,820),undefined)
})
test('opponent turn inspection uses only the human hand and its actual slots',()=>{
  const human=new Hand(),bot=new Hand()
  human.add(card);bot.add({...card,name:'Скрытая'})
  const b={activeTop:true,cards:[{x:200,y:700,width:80,height:120}]}
  const g={duel:{rival:{seat:0,hand:human},active:{seat:1,hand:bot}},arena:{finished:false}}
  assert.equal(humanSlot(g,b,200,700),human.cards[0])
  assert.equal(humanSlot(g,b,200,40),undefined)
  assert.equal(humanSlot(g,{...b,activeTop:false},200,700),undefined)
  g.arena.finished=true
  assert.equal(humanSlot(g,b,200,700),undefined)
})
