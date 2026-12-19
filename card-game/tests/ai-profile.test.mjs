import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {releaseDecks} from '../src/release/duelDecks.ts'
import {profile,links} from '../src/ai/profile.ts'
import {features,initial,validate,adjustment,predict,schema,legacySchema,upgrade} from '../src/ai/model.ts'
import {train} from '../src/lab/train.ts'
import {Match} from '../src/arena/match.ts'
import {observe} from '../src/ai/simulator.ts'
const pool=discoveryCatalog({}),decks=releaseDecks(pool)
const card=n=>pool.find(c=>c.cardId==='VB-B2000'+String(n).padStart(3,'0'))
const deck=cards=>({cards,id:'custom-9',name:'Смешанная'})
function game(){
 const g=new Match([],100,pool)
 g.startDuel(decks[0].cards,decks[1].cards,()=>.25)
 return observe(g)
}
test('profile follows mechanics and multiplicity, never names, artwork, order or path',()=>{
 const cards=[card(21),card(25),card(31),card(33)]
 const mix=profile(cards)
 assert.deepEqual(profile(cards.map(c=>({...c,cardId:'new',name:'X',archetype:'shared',art:'07'})).reverse()),mix)
 assert.ok(mix.combo>0)
 assert.equal(mix.freeze,1/4)
 assert.equal(mix.burn,1/4)
 assert.equal(profile([card(21)]).combo,0)
 assert.ok(profile([card(21),card(21)]).combo>0)
 assert.equal(profile([card(21),card(25),card(21)]).freeze,2/3)
 assert.deepEqual(links(cards),['freeze','burn'])
 assert.ok(Object.values(profile([])).every(x=>x===0))
})
test('real producers, conditions, equipment and payoffs link across different cards',()=>{
 for(const [a,b,key] of [[24,22,'freeze'],[24,23,'freeze'],[24,27,'freeze'],[29,32,'burn'],[9,10,'armor'],[46,47,'growth'],[45,52,'heal'],[53,54,'foreign']])
   assert.ok(links([card(a),card(b)]).includes(key),key)
 assert.ok(links([pool.find(c=>c.kind==='weapon'),card(7)]).includes('weapon'))
 assert.equal(links([card(21),card(33)]).length,0)
 assert.equal(new Set(decks.map(d=>JSON.stringify(profile(d.cards)))).size,decks.length)
})
test('same composition has identical neural inputs and tactical policy under any deck ID',()=>{
 const g=game(),a=deck([card(24),card(25)]),b={...a,id:'ice'}
 assert.deepEqual(features(g,profile(a.cards)),features(g,profile(b.cards)))
 assert.equal(adjustment(null,a)(g),adjustment(null,b)(g))
 assert.ok(!schema.includes('ice'))
 assert.ok(schema.includes('deck.freeze'))
 assert.equal(features(g,profile(a.cards)).length,schema.length)
})
test('legacy export stays playable and continuation transfers common features to a separate generation',async()=>{
 const old=validate({rules:'VB-0.11.0',schema:legacySchema,generation:9,w:legacySchema.flatMap((_,i)=>Array(32).fill(i/100)),v:Array(33).fill(.04)})
 const before=JSON.stringify(old),g=game(),p=profile(decks[0].cards)
 assert.equal(legacySchema.length,57)
 assert.ok(Number.isFinite(adjustment(old,decks[0])(g)))
 const next=upgrade(old)
 assert.equal(predict(old,features(g,'unknown')),predict(next,features(g,p)))
 assert.throws(()=>validate({...old,schema}))
 const result=await train(old,[{x:features(g,p),y:1}])
 assert.equal(result.generation,10)
 assert.deepEqual(result.schema,schema)
 assert.equal(JSON.stringify(old),before)
})

import {roster} from '../src/lab/roster.ts'
import {game as simulate} from '../src/lab/series.ts'
import {pairing} from '../src/lab/schedule.ts'
test('hand signals change for a generated card and respect school restrictions',()=>{
 const g=game(),p=profile([])
 while(g.hand.cards.length)g.hand.remove()
 g.hand.add(card(30))
 g.hand.add(card(24))
 const x=()=>features(g,p)[schema.indexOf('hand.pair.spell')]
 assert.equal(x(),0)
 g.hand.add({...card(29),cardId:'new'})
 assert.equal(x(),1)
 assert.ok(links([card(29),card(36)]).includes('burn'))
})
test('local hybrid and standard decks participate with the correct seat profiles',()=>{
 const ids=decks[2].cards.map(c=>c.cardId)
 ids[0]=card(31).cardId
 const lists=[{name:'Опыт',id:'custom-test',faction:'college',ids}]
 const data=roster({edits:{},lists}),index=decks.length
 assert.equal(data.decks.length,index+1)
 const p=data.profiles[index]
 assert.ok(p.freeze&&p.burn)
 const pair=pairing(0,52,index,0,data.decks.length)
 const it=simulate(pair,[null,initial()],6,data)
 let end=it.next()
 while(!end.done)end=it.next()
 for(const {seat,x} of end.value.samples){
   assert.equal(x.length,schema.length)
   assert.equal(x[schema.indexOf('deck.burn')],data.profiles[seat?0:index].burn)
 }
})

test('a new recipe contributes both branches to mixed synergies without any catalog entry',()=>{
 const custom={kind:'spell',name:'Опыт',cost:3,art:'06',description:'',spell:'bolt',
   recipe:{version:2,keywords:[],effects:[{when:'play',steps:[
     {if:'chosenFrozen',then:[{action:'burn',target:'enemies',amount:1}],
       else:[{action:'freeze',target:'chosenUnit'}]}
   ]}]}}
 const a=profile([custom,card(25),card(33)])
 assert.equal(a.combo,2/3)
 assert.equal(a['pair.freeze'],1/3)
 assert.equal(a['pair.burn'],1/3)
 const g=game()
 g.arena.hurtHero(g.arena.enemyHero,4)
 assert.notEqual(adjustment(null,deck([custom]))(g),adjustment(null,deck([card(42)]))(g))
})
