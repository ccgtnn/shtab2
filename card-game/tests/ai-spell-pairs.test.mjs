import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {pairedRisk} from '../src/ai/replyOdds.ts'
import {execute,settle,layout,observe} from '../src/ai/simulator.ts'
import {forecastRisk} from '../src/ai/spellRisk.ts'
import {incoming} from '../src/ai/defense.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {playDecks} from '../src/release/duelDecks.ts'
import {plan} from '../src/ai/tactics.ts'

const pool=discoveryCatalog({}),decks=playDecks(pool)
const spells=id=>[...new Set(decks.find(d=>d.id===id).cards)].filter(c=>c.kind==='spell')
const [spark,fire,blast]=spells('flame'),[starter,,finish]=spells('blades')
const body={name:'Отряд',kind:'creature',cost:1,attack:1,health:2,art:'06',description:''}
function position(mana,hp,faction='college'){
  const g=new Match([],100,pool),deck=Array(30).fill(body)
  g.startDuel(deck,deck,()=>.999,['legions',faction])
  while(g.hand.cards.length)g.hand.remove()
  g.duel.rival.maximum=mana-1
  g.arena.hurtHero(g.arena.ownHero,30-hp)
  layout(g)
  return g
}
function risk(g,...cards){
  const v=observe(g),mana=v.duel.rival.maximum+1
  return forecastRisk(v,{mana,profiles:[{weight:1,spells:cards}]})(v,incoming(v))
}

test('ignite then detonate once, pay both costs and reserve mana for the power',()=>{
  const g=position(4,4)
  assert.equal(risk(g,blast),0)
  assert.equal(risk(g,fire,blast),0)
  assert.ok(risk(g,blast,spark)>0)
  g.states.grant(g.arena.ownHero,{armor:1})
  assert.equal(risk(g,spark,blast),0)
  g.duel.rival.maximum=5
  assert.ok(risk(g,spark,blast)>0)
  g.states.protectedHeroes.add(g.arena.ownHero)
  assert.equal(risk(g,spark,blast),0)
})

test('existing burn, spell power, and a spell without initial damage',()=>{
  const g=position(5,5),a=g.arena
  assert.equal(risk(g,fire,blast),0)
  const mage=placeCreated(g,body,false)
  g.states.grant(mage,{spellPower:1,freeze:true})
  assert.ok(risk(g,fire,blast)>0)
  g.states.grant(a.ownHero,{burn:2})
  assert.ok(risk(g,blast)>0)
  assert.equal(g.states.get(a.ownHero).burn,2)
})

test('the first spell needs a legal target, previous-play filters and two separate copies',()=>{
  const g=position(2,4,'mirage')
  assert.equal(risk(g,starter,finish),0)
  const id=placeCreated(g,body,true)
  assert.ok(risk(g,starter,finish)>0)
  const changed=structuredClone(finish)
  changed.recipe.effects[0].steps[0].previous.filter='creature'
  assert.equal(risk(g,starter,changed),0)
  g.states.grant(id,{cloak:true})
  assert.equal(risk(g,starter,finish),0)
  const h=position(4,6,'mirage')
  assert.equal(risk(h,finish),0)
  assert.ok(risk(h,finish,finish)>0)
  const p=h.duel.rival
  while(p.hand.cards.length)p.hand.remove()
  assert.equal(risk(h,finish,finish),0)
})

test('public forecast ignores actual hand, deck order and random source',()=>{
  const g=position(4,6,'mirage'),p=g.duel.rival
  function read(){
    const v=observe(g)
    return [forecastRisk(v)(v,incoming(v)),plan(v,96)]
  }
  const before=read()
  assert.ok(before[0]>0&&before[1].visited<=96)
  for(const {id} of p.hand.cards)p.hand.replace(id,finish)
  p.deckSnapshot=()=>assert.fail('hidden order')
  g.random=()=>assert.fail('random')
  assert.deepEqual(read(),before)
  g.played.push({owner:g.arena.enemyHero,card:{...finish,name:'Другая',cardId:'different'}})
  const after=read()[0]
  assert.ok(after>0&&after<before[0]) // equip plus sharpen remains possible
  const card=spells('blades').find(c=>c.recipe.effects[0].steps[0].action==='weaponBuff')
  g.played.push({owner:g.arena.enemyHero,card},{owner:g.arena.enemyHero,card})
  assert.equal(read()[0],0)
})

test('overlapping pairs and single replies match exhaustive hands without adding risks',()=>{
  const edges=[3,5,6,12,48]
  for(const defeat of [12,19,30])for(let k=1;k<=7;k++){
    const costs=[0,3,0,defeat,4,0,12]
    let n=0,sum=0
    for(let mask=1;mask<128;mask++){
      const selected=costs.filter((_,i)=>mask&(1<<i))
      if(selected.length!==k)continue
      n++
      sum+=edges.some(e=>(mask&e)===e)?defeat:Math.max(...selected)
    }
    assert.ok(Math.abs(pairedRisk(costs,edges,k-1,8-k,defeat)-sum/n)<1e-9)
  }
})

test('remove the last point of a two-spell lethal, but take a confirmed win first',()=>{
  const g=position(4,7,'mirage'),a=g.arena
  a.insert({...body,attack:2},0,true)
  const foe=placeCreated(g,{...body,health:1},false)
  g.duel.rival.maskPile(6,body)
  layout(g)
  const move=()=>plan(observe(g),96).steps[0]
  g.duel.rival.maximum=2
  assert.equal(move().to,a.enemyHero)
  g.duel.rival.maximum=3
  assert.equal(move().to,foe)
  a.hurtHero(a.enemyHero,28)
  assert.equal(move().to,a.enemyHero)
})

test('projected thresholds agree with the engine for ignition, detonation and repeat casts',()=>{
  for(const [first,last,hp] of [[spark,blast,4],[fire,blast,4],[finish,finish,6]]){
    const mana=first.cost+last.cost
    const g=position(mana,hp,first.faction)
    assert.ok(risk(g,first,last)>0)
    assert.equal(risk(position(mana,hp+1,first.faction),first,last),0)
    const hand=g.duel.rival.hand
    while(hand.cards.length)hand.remove()
    hand.add(first)
    hand.add(last)
    assert.ok(g.turn()&&settle(g))
    for(const {id} of g.hand.cards.slice(0,2)){
      const move={kind:'cast',id,to:g.arena.enemyHero}
      assert.ok(execute(g,move,layout(g))&&settle(g,move))
    }
    assert.equal(g.arena.shown[g.arena.enemyHero],0)
  }
})
