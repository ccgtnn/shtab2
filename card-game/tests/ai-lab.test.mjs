import test from 'node:test'
import assert from 'node:assert/strict'
import {profile} from '../src/ai/profile.ts'
import {features,validate,predict,initial,schema} from '../src/ai/model.ts'
import {train} from '../src/lab/train.ts'
import {Match} from '../src/arena/match.ts'
import {catalog} from './legacyDeck.ts'
import {observe} from '../src/ai/simulator.ts'
import {pairing} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'

test('position encoder ignores enemy hand, opposing archetype, hidden piles and RNG',()=>{
 const cards=catalog(),g=new Match(cards)
 g.startDuel(cards,cards,()=>.5)
 const x=features(observe(g),profile(cards))
 g.duel.rival.hand.cards[0].card=cards.at(-1)
 g.random=()=>{throw Error('future randomness')}
 assert.deepEqual(features(observe(g),profile(cards)),x)
 assert.notDeepEqual(features(observe(g),profile([])),x)
 assert.equal(x.length,schema.length)
 assert.ok(x.every(Number.isFinite))
})
test('TensorFlow training improves a labelled sample without mutating parent',async()=>{
 const x=schema.map(()=>.3),m=initial(),before=predict(m,x)
 const next=await train(m,[{x,y:1}])
 assert.equal(predict(m,x),before)
 assert.ok(predict(next,x)>before)
 assert.equal(next.generation,1)
 assert.deepEqual(validate(JSON.parse(JSON.stringify(next))),next)
 for(const bad of [{rules:'old'},{schema:[]},{w:[NaN]},{v:[]},{generation:-1}])
  assert.throws(()=>validate({...next,...bad}))
})
test('paired trials swap competitors while keeping decks, seed and search budget',()=>{
 const a=pairing(0,93,1,2),b=pairing(1,93,1,2)
 assert.equal(a.seat,0)
 assert.equal(b.seat,1)
 assert.deepEqual({...a,seat:1},b)
})
test('replay is reproducible, labels follow the perspective of the moving seat',()=>{
 function run(){
  const it=game(pairing(0,54,1,2),[null,null],6)
  let step=it.next()
  while(!step.done)step=it.next()
  return step.value
 }
 const a=run(),b=run()
 assert.deepEqual(a.frames,b.frames)
 assert.ok(a.samples.length>2)
 assert.ok(a.samples.every(s=>s.y===(a.winner===-1?.5:Number(a.winner===s.seat))))
})
test('rotation covers every starting archetype without a mirror unless requested',()=>{
 for(let offset=0;offset<6;offset++){
  const pairs=Array.from({length:6},(_,i)=>pairing(i*2,100+offset))
  assert.equal(new Set(pairs.map(p=>p.first)).size,6)
  for(const p of pairs)assert.notEqual(p.first,p.second)
 }
 assert.equal(pairing(0,101,2,2).second,2)
})
