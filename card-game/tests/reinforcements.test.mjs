import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {reinforcements,isReinforcement} from '../src/domain/reinforcements.ts'
import {artPath,releaseArt} from '../src/domain/gallery.ts'
import {supported} from '../src/domain/effects/runtime.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {Secrets} from '../src/arena/secrets.ts'
import {resolveCombined} from '../src/arena/combined.ts'

const pool=discoveryCatalog({}).filter(c=>isReinforcement(c.cardId))
const card=n=>pool.find(c=>c.cardId===reinforcements.find(r=>r.slot===n).id)
test('Подкрепление — полный каталог, уникальные ID и иллюстрации',()=>{
  assert.equal(reinforcements.length,41)
  assert.equal(new Set(reinforcements.map(c=>c.id)).size,41)
  for(const {id,art} of reinforcements){
    assert.equal(releaseArt(id),art)
    for(const size of ['tokens','cards','large']){
      const file=readFileSync('public/art/'+artPath(art,size))
      assert.equal(file.toString('ascii',8,12),'WEBP')
    }
  }
})
test('Подкрепление — в колодах только поддерживаемые рецепты',()=>{
  assert.equal(pool.length,23)
  for(const c of pool){
    assert.equal(supported(c,c.recipe),true,c.name)
    assert.equal(c.art,releaseArt(c.cardId))
  }
})
test('Ложная цель отменяет атаку существа по герою, возвращает нападающего за +2',()=>{
  const secrets=new Secrets(),unit=card(37),returned=[]
  secrets.arm({owner:8,card:card(31)})
  const g={arena:{hero:id=>id>=7,row:i=>i?[2]:[1],shown:{1:1},friendly:id=>id===1,
    withdraw:id=>id===1,card:()=>unit,enemyHero:8},rowChanged(){},states:{remove(){}},justSummoned:new Set(),
    hand:{add:(c,d)=>returned.push([c,d]),cards:[{card:unit}],cost:()=>4},history:{step(){}},reactions:{emit(){}}}
  assert.equal(secrets.intercept(g,7,8),8)
  assert.equal(secrets.intercept(g,1,2),2)
  assert.equal(secrets.intercept(g,1,8),undefined)
  assert.deepEqual(returned,[[unit,2]])
  assert.equal(secrets.count(8),0)
})
test('Добор за солдат ограничен тремя, горение проверяется только у врагов',()=>{
  const counts=[],burn=new Set([1])
  const g={arena:{row:i=>i?[6]:[1,2,3,4,5],enemyHero:8,card:id=>({tribe:id===1?'machine':'soldier'})},
    states:{get:id=>({burn:Number(burn.has(id))})},drawCards:s=>counts.push(s.amount)}
  const play=n=>resolveCombined(g,card(n).recipe.effects[0].steps[0],card(n),card(n).cost,-1)
  play(22)
  play(7)
  burn.add(6)
  play(7)
  assert.deepEqual(counts,[3,1,2])
})
test('Бронебойный снаряд использует броню без расхода, Тройной выстрел разделяет попадания',()=>{
  const steps=n=>card(n).recipe.effects[0].steps[0].steps
  assert.deepEqual(steps(3),[{op:'damage',amount:{from:'armor',factor:1}}])
  assert.deepEqual(steps(20),Array(3).fill({op:'damage',amount:1}))
  assert.deepEqual(steps(10),[{op:'allies',amount:2},{op:'draw',amount:1}])
})
test('Ледяной фамильяр использует заморозку существа и фильтр противника',()=>{
  assert.deepEqual(card(5).battlecry,{kind:'freeze',target:'creature'})
  assert.equal(card(5).recipe.effects[0].steps[0].filter.side,'enemy')
})
import {Reactions} from '../src/arena/reactions.ts'
test('Погибшие звери и солдаты вызывают разные реакции, чужая карта усиливает паразита',()=>{
  const reactions=new Reactions(),buffs={},draws=[]
  const g={arena:{ownHero:7,row:()=>[12,18,21],card},history:{step(){}},cries:{},
    factionFor:()=>'arcanum',drawCards:s=>draws.push(s.amount),
    states:{get:id=>buffs[id]??{},grant:(id,delta)=>buffs[id]={...buffs[id],...delta}}}
  const death=tribe=>reactions.emit(g,'allyDeath',7,4,undefined,{kind:'creature',tribe})
  death('machine')
  death('beast')
  assert.deepEqual(draws,[1])
  assert.deepEqual(buffs,{})
  death('soldier')
  assert.deepEqual(draws,[1])
  assert.deepEqual(buffs,{21:{attackBonus:1,growth:1}})
  for(const slot of [9,37,5])reactions.emit(g,'cardPlayed',7,slot,undefined,card(slot))
  assert.deepEqual(buffs[12],{attackBonus:1,growth:1})
})
