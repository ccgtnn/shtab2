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
  assert.equal(pool.length,41)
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

import {Match} from '../src/arena/match.ts'
import {boarding,castSpecial,enter} from '../src/arena/reinforcement.ts'

function battle(){
  const g=new Match([],100,discoveryCatalog({}))
  g.prepareDuel([],[])
  g.random=()=>0
  return g
}

test('Осадный мамонт — разрешены отказ и оплата ровно пяти брони',()=>{
  for(const accept of [false,true]){
    const g=battle(),a=g.arena,id=a.insert(card(4),0)
    g.states.grant(a.ownHero,{armor:6})
    g.cries.landing=id
    g.cries.land(g)
    assert.ok(g.decisions.answer(g.decisions.pending,accept?0:null))
    assert.equal(g.states.get(a.ownHero).armor,accept?1:6)
    assert.equal(a.power(id),card(4).attack+(accept?5:0))
    assert.equal(!!g.states.get(id).rush,accept)
  }
})
test('Возмездие — выбран второй союзник, урон уходит в героя противника один раз',()=>{
  const g=battle(),a=g.arena,first=a.insert(card(4),0),second=a.insert(card(37),1)
  const hits=[]
  g.spells.start=(_,target,bonus,amount)=>{hits.push([target,amount]);return true}
  const cast=castSpecial(g,'revenge',card(15),a.enemyHero,2)
  assert.ok(g.decisions.answer(g.decisions.pending,1))
  assert.ok(cast.resume())
  assert.ok(!cast.resume())
  assert.ok(a.shown[first]&&!a.shown[second])
  assert.deepEqual(hits,[[a.enemyHero,card(37).attack]])
})
test('Абордаж учитывает свободные места и немоту',()=>{
  const g=battle(),a=g.arena,id=a.insert(card(2),0)
  for(let i=1;i<6;i++)a.insert(card(37),i)
  g.states.grant(id,{silenced:true})
  boarding(g)
  assert.equal(a.row(0).length,6)
  g.states.grant(id,{silenced:false})
  boarding(g)
  assert.equal(a.row(0).length,7)
  assert.ok(g.states.get(a.row(0)[1]).rush)
})
test('Заражение врага создаёт споры у заклинателя, поглощение даёт +4/+4',()=>{
  const g=battle(),a=g.arena,id=a.spawnOpposite(card(37))
  castSpecial(g,'infect',card(27),id,1)
  a.destroy(id)
  g.onFallen(false,id)
  assert.equal(a.row(0).length,2)
  const unit=a.insert(card(28),2)
  enter(g,unit,'absorb')
  assert.deepEqual(a.row(0),[unit])
  assert.equal(a.power(unit),card(28).attack+4)
  assert.equal(a.shown[unit],card(28).health+4)
})
test('Нокс заполняет руку до десяти существами с атакой 1',()=>{
  const g=battle(),id=g.arena.insert(card(45),0),start=g.hand.cards.length
  enter(g,id,'fill')
  assert.equal(g.hand.cards.length,10)
  assert.ok(g.hand.cards.slice(start).every(({card:c})=>c.attack===1&&!c.token))
})
test('Спринтеру нужен другой зверь, исполину — восемь кристаллов',()=>{
  const g=battle(),a=g.arena,id=a.insert(card(17),0)
  assert.equal(a.power(id),2)
  const second=a.insert(card(17),1)
  assert.equal(a.power(id),4)
  a.destroy(second)
  assert.equal(a.power(id),2)
  g.player.maximum=7
  const giant=a.insert(card(25),1)
  assert.equal(a.shown[giant],4)
  g.player.maximum=8
  g.states.onAuraChange()
  assert.deepEqual([a.power(giant),a.shown[giant]],[6,8])
})
test('Щит получают только соседи, секрет снимается только у врага',()=>{
  const g=battle(),a=g.arena,ids=[37,37,23,37].map((n,i)=>a.insert(card(n),i))
  enter(g,ids[2],'flank')
  assert.deepEqual(ids.map(id=>!!g.states.get(id).divine),[false,true,false,true])
  for(const owner of [a.ownHero,a.enemyHero])g.secrets.arm({owner,card:card(31)})
  enter(g,a.insert(card(40),4),'dispel')
  assert.equal(g.secrets.count(a.ownHero),1)
  assert.equal(g.secrets.count(a.enemyHero),0)
})
test('Горение и метка срабатывают на разные события',()=>{
  const g=battle(),a=g.arena,id=a.spawnOpposite(card(37))
  a.insert(card(8),0)
  a.insert(card(19),1)
  g.reactions.emit(g,'spellCast',a.ownHero)
  assert.equal(g.states.get(id).burn,1)
  assert.ok(!g.states.get(id).marked)
  g.reactions.emit(g,'turnEnd',a.ownHero)
  assert.ok(g.states.get(id).marked)
})
test('Заморозка врагов даёт броню, разрушение снимает максимум десять',()=>{
  const g=battle(),a=g.arena,id=a.spawnOpposite(card(37))
  for(const k of [id,a.enemyHero,a.ownHero])g.states.grant(k,{freeze:1})
  enter(g,a.insert(card(6),0),'frostArmor')
  assert.equal(g.states.get(a.ownHero).armor,4)
  g.states.grant(a.enemyHero,{armor:13})
  enter(g,a.insert(card(41),1),'shatter',a.enemyHero)
  assert.equal(g.states.get(a.enemyHero).armor,3)
})
test('Обмен характеристик, ослабление до нуля, серия приёмов',()=>{
  const g=battle(),a=g.arena,id=a.spawnOpposite(card(37)),unit=a.insert(card(44),0)
  enter(g,unit,'swap',id)
  assert.deepEqual([a.power(id),a.shown[id]],[1,3])
  castSpecial(g,'weaken',card(11),id,1)
  assert.equal(a.power(id),0)
  g.plays.record(g,card(9))
  castSpecial(g,'dance',card(30),unit,1)
  assert.equal(a.power(unit),card(44).attack+4)
})
test('Кузнец улучшает атаку и оставшуюся прочность своего оружия',()=>{
  const g=battle(),id=g.arena.insert(card(29),0)
  g.gear.equip(0,{cardId:'test',attack:2,durability:2})
  enter(g,id,'forge')
  const slot=g.gear.slot(0)
  assert.deepEqual([slot.weapon.attack,slot.remaining],[3,3])
})
