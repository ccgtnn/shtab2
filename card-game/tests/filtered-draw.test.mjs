import test from 'node:test'
import assert from 'node:assert/strict'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {Match} from '../src/arena/match.ts'
import {Player} from '../src/domain/duel.ts'
import {drawEffect} from '../src/arena/draw.ts'
import {trialSupport} from '../src/arena/catalog.ts'

const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
const fire=card(42),ice=card(43),unit=card(38)
const search={action:'draw',target:'search',amount:2,kind:'spell',school:'distinct',delta:-1}
const player=cards=>new Player(1,cards.toReversed(),()=>.999,()=>0)
test('040 · rejected cast leaves reserve intact, payment draws two schools with isolated discounts',()=>{
 const g=new Match([card(40),fire,fire,ice,unit])
 g.reset(0,1,0)
 const deck=g.player.deckSnapshot()
 assert.equal(g.cast(1,g.arena.enemyHero),false)
 assert.deepEqual(g.player.deckSnapshot(),deck)
 assert.ok(g.cast(1))
 assert.deepEqual(g.hand.cards.map(x=>x.card.school).sort(),['fire','ice'])
 for(const {card:c} of g.hand.cards)assert.equal(g.hand.cost(c),c.cost-1)
 assert.equal(g.hand.cost(fire),fire.cost)
 assert.equal(g.player.remaining,2)
})
test('different schools skip untyped spells and repeats, preserve order and reset per action',()=>{
 const g=new Match([]),plain={...ice,school:undefined},p=player([plain,unit,fire,fire])
 drawEffect(g,p,search,false,'Тест')
 assert.deepEqual(p.deckSnapshot(),[plain,unit,fire])
 assert.equal(p.hand.cards.length,1)
 drawEffect(g,p,search,false,'Тест')
 assert.equal(p.hand.cards.length,2)
 assert.equal(p.fatigue,0)
})
test('burn consumes the school, empty search never causes fatigue',()=>{
 const g=new Match([]),p=player([fire,fire,ice])
 for(let i=0;i<10;i++)p.hand.add(unit)
 drawEffect(g,p,search,false,'Тест')
 assert.deepEqual(p.deckSnapshot(),[fire])
 assert.equal(p.hand.cards.length,10)
 drawEffect(g,p,search,false,'Тест')
 assert.equal(p.fatigue,0)
 assert.equal(p.draw(),'fatigue')
})
test('printed cost combines with type and school, discount stops at zero',()=>{
 const p=player([unit,fire,ice])
 drawEffect(new Match([]),p,{...search,school:'ice',cost:{op:'max',value:ice.cost},delta:-99},false,'Тест')
 assert.equal(p.hand.cost(p.hand.cards[0].card),0)
 assert.deepEqual(p.deckSnapshot(),[unit,fire])
})
test('invalid search combinations rejected at import',()=>{
 const valid=step=>validRecipe({version:2,keywords:[],effects:[{when:'play',steps:[step]}]})
 assert.ok(valid(search))
 for(const patch of [{target:'deck'},{kind:'weapon'},{school:'lava'},{delta:100},{cost:{op:'min',value:-1}},{extra:true}])
   assert.equal(valid({...search,...patch}),false)
})
test('040 trial keeps different schools in reserve',()=>{
 const c=card(40),deck=[c,unit]
 const {hand}=trialSupport(deck,c,[fire,ice])
 assert.deepEqual(deck.filter(x=>!hand.includes(x)&&x!==c).map(x=>x.school).sort(),['fire','ice'])
})
test('owner of a rival draw receives only matching creatures at printed cost',()=>{
 const g=new Match([])
 g.startDuel(Array(7).fill(fire),Array(8).fill(unit))
 const active=g.duel.active,rival=g.duel.rival
 const step={action:'draw',target:'search',kind:'creature',amount:1,delta:2}
 const before=active.remaining
 for(const [op,value] of [['min',3],['max',1],['equal',3]]){
   g.drawCards({...step,cost:{op,value}},false,'Проверка')
   assert.equal(rival.remaining,4)
 }
 g.drawCards({...step,cost:{op:'equal',value:2}},false,'Проверка')
 assert.equal(active.remaining,before)
 assert.equal(rival.remaining,3)
 assert.equal(rival.hand.cost(rival.hand.cards.at(-1).card),4)
 assert.equal(rival.hand.cost(rival.hand.cards[0].card),2)
})
