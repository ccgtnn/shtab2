import {reinforcementEdits} from '../src/release/reinforcements.ts'
import {second} from '../src/release/second.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {deckFaction,belongs} from '../src/domain/effects/factionFilter.ts'
import {copyPool,copyCards} from '../src/arena/cardCopy.ts'
import {offerCards} from '../src/arena/cardChoice.ts'
import {validCopy} from '../src/domain/effects/cardCopy.ts'
import {Match} from '../src/arena/match.ts'

const pool=discoveryCatalog({})
const orion=pool.find(x=>x.name.startsWith('Орион,'))
const step=orion.recipe.effects[0].steps[0]
const local=pool.find(x=>x.faction==='legions'),foreign=pool.find(x=>x.faction==='college')
function setup(){
 const g=new Match([local,orion],100,pool)
 g.reset(1,0,1)
 g.random=()=>0
 return g
}
test('discovery includes only playable prototypes and saved creations once',()=>{
 assert.equal(pool.length,94+second.active.size+Object.keys(reinforcementEdits).length)
 assert.ok(pool.every(x=>!x.token))
 const edited=discoveryCatalog({'VB-00000001':{template:'blank',name:'Образец'},'VB-B2000091':{template:'blank',name:'Правка',releaseId:'VB2-091'}})
 assert.equal(edited.length,pool.length+1)
 assert.ok(edited.some(c=>c.name==='Правка')&&!edited.some(c=>c.name===orion.name))
})
test('deck identity ignores neutrals, resolves ties by order, stays fixed after draws',()=>{
 assert.equal(deckFaction([orion,local,foreign]),'legions')
 assert.equal(deckFaction([orion,local,foreign,foreign]),'college')
 assert.equal(deckFaction([orion]),'neutral')
 assert.ok(!belongs(orion,'foreign','legions')&&belongs(foreign,'foreign','legions'))
 assert.ok(belongs(local,'own','legions')&&belongs(local,'legions','college'))
 const g=setup()
 g.startDuel([local,orion],[foreign,orion])
 assert.equal(g.factionFor(true),'legions')
 assert.equal(g.factionFor(false),'college')
})
test('Orion samples three different cards, ignores opponent, current play and neutrals',()=>{
 for(const bonus of [false,true]){
  const g=setup(),owner=g.arena.ownHero
  g.played.push({owner:g.arena.enemyHero,card:foreign},{owner,card:orion},{owner,card:foreign,unit:42})
  if(bonus)g.played.push({owner,card:foreign})
  offerCards(g,step,42)
  const q=g.decisions.pending
  assert.equal(new Set(q.cards).size,3)
  assert.ok(q.cards.every(x=>x.faction!=='neutral'&&x.faction!=='legions'))
  assert.ok(g.decisions.answer(q,1))
  assert.equal(g.hand.cards.length,bonus?2:1)
  assert.ok(g.hand.cards.every(x=>x.card.name===q.cards[1].name))
 }
})
test('automatic generation shares filters, history threshold and capacity',()=>{
 const g=setup(),s={...step.copy,faction:'college',amount:2,kind:'spell',bonus:{faction:'own',minimum:2,extra:2}}
 assert.ok(copyPool(g,s,true).every(x=>x.kind==='spell'&&x.faction==='college'))
 g.played.push(...[local,local].map(card=>({owner:g.arena.ownHero,card})))
 copyCards(g,s,true)
 assert.equal(g.hand.cards.length,6)
 copyCards(g,s,true)
 assert.equal(g.hand.cards.length,10)
})
test('invalid faction filters, history limits and catalog orders are rejected',()=>{
 for(const patch of [{side:'enemy'},{order:'top'},{faction:'xxx'},{bonus:null},{bonus:{faction:'own',minimum:0,extra:1}},{bonus:{faction:'own',minimum:1,extra:1,stray:true}}])
  assert.ok(!validCopy({...step.copy,...patch}))
})
test('trial offers a playable helper without forging a past play',async()=>{
 const {trialSupport,catalog}=await import('../src/arena/catalog.ts')
 const deck=[...catalog(),orion]
 const helper=trialSupport(deck,orion).hand[0]
 assert.equal(helper.kind,'creature')
 assert.ok(helper.cost+orion.cost<=10&&belongs(helper,'foreign',deckFaction(deck)))
})
