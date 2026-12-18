import {catalog,trialGraves} from '../src/arena/catalog.ts'
import {withdraw} from '../src/arena/handEffects.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {cardText} from '../src/arena/inspect.ts'
import {selectFallen} from '../src/domain/effects/graveyard.ts'

function card(n,step,when){
 const e=structuredClone(prototypeFor(cards[n-1])),id='VB-12345678'
 if(step)e.recipe.effects=[{when:when??'play',steps:[step]}]
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
const grave={side:'ally',order:'highest'}
const step={action:'create',target:'free',zone:'board',amount:1,grave}
function kill(g,...ids){
 const a=g.arena,rows=[a.row(0),a.row(1)]
 for(const id of ids)a.hurt(id,99)
 const q=new Aftermath(g,rows)
 q.advance(g,3000)
 return q
}
test('grave selection filters before ranking, stable latest tie, injected random, no consumption',()=>{
 const entries=[card(80),card(4),card(85),card(85)].map((card,i)=>({owner:i===3?2:1,card}))
 entries[1].card.tribe='beast'
 const pick=patch=>selectFallen(entries,1,{...grave,...patch},()=>0)
 assert.equal(pick({}),entries[2].card)
 assert.equal(pick({side:'either'}),entries[3].card)
 assert.equal(pick({order:'lowest'}),entries[1].card)
 assert.equal(pick({order:'latest',maxCost:4}),entries[1].card)
 assert.equal(pick({order:'random'}),entries[0].card)
 assert.equal(pick({tribe:'beast'}),entries[1].card)
 assert.equal(pick({minCost:6}),undefined)
 assert.equal(entries.length,4)
})
test('094 · two independent steps resurrect printed creatures in order, no repeated cry',()=>{
 const c=card(94),g=new Match([c]),a=g.arena
 g.reset(0,1,0)
 const first=a.insert(card(4),0),id=a.insert(card(80),1)
 g.states.grant(id,{burn:2,attackBonus:5})
 a.passBoard()
 const enemy=a.insert(card(8),0)
 a.passBoard()
 kill(g,first,id,enemy)
 g.hand.setMana(10)
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 const p=g.field.expanded()[0]
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 g.layout(390,844,read(null,'phone'))
 g.play.advance(5000)
 g.advance(1)
 assert.deepEqual(a.row(0).map(i=>[a.card(i).name,a.power(i),a.shown[i]]),[[c.name,8,8],[card(80).name,4,4],[card(8).name,4,4]])
 assert.ok(g.states.get(a.row(0)[1]).taunt)
 assert.ok(!g.states.get(a.row(0)[1]).burn)
 assert.match(cardText(c),/самого дорогого.*4\/4.*вражеского.*4\/4/)
 assert.equal(g.graveyard.length,3)
 g.reset()
 assert.equal(g.graveyard.length,0)
})
test('death wave is recorded before reservations, including the other side',()=>{
 const g=new Match([]),a=g.arena
 g.reset(6,0,1)
 const id=a.insert(card(4,{...step,amount:3,grave:{...grave,side:'enemy'}},'death'),0)
 g.states.grant(id,a.card(id).abilities)
 const q=kill(g,id,a.row(1)[0])
 assert.equal(q.tokens.size,1)
 assert.equal(a.row(0).length,7)
 assert.equal(g.graveyard.length,2)
})
test('spell checks history before payment, hero identity survives passing the board',()=>{
 const g=new Match([card(6,{...step,zone:'hand'})]),a=g.arena
 g.reset(0,1,0)
 assert.equal(g.cast(1),false)
 const id=a.insert(card(80),0)
 kill(g,id)
 a.passBoard()
 assert.equal(g.cast(1),false)
 a.passBoard()
 assert.ok(g.cast(1))
 assert.equal(g.hand.cards[0].card.name,card(80).name)
 assert.equal(g.graveyard.length,1)
})
test('reject ambiguous sources and invalid grave filters',()=>{
 for(const patch of [{grave:null},{grave:{...grave,side:'self'}},{grave:{...grave,order:'all'}},{grave:{...grave,minCost:3,maxCost:2}},{grave:{...grave,tribe:'bad'}},{grave:{...grave,extra:0}},{stats:{attack:1,health:0}},{token:{}},{grant:{}}]){
  assert.ok(!validRecipe({version:2,keywords:[],effects:[{when:'play',steps:[{...step,...patch}]}]}))
 }
})

test('trial populates only requested sides with matching examples',()=>{
 const deck=catalog(),g=new Match(deck)
 assert.deepEqual(trialGraves(deck,card(4),g.arena),[])
 const entries=trialGraves(deck,card(94),g.arena)
 assert.deepEqual(entries.map(x=>x.owner),[g.arena.ownHero,g.arena.enemyHero])
 assert.notEqual(entries[0].card.name,entries[1].card.name)
 assert.equal(g.graveyard.length,0)
})
test('turn end copies one record twice, no matching entry skips without losing the turn',()=>{
 const g=new Match([card(4,{...step,amount:2},'turnEnd')]),a=g.arena
 g.reset(0,1,0)
 a.insert(g.hand.cards[0].card,0)
 assert.ok(g.turn())
 assert.equal(a.row(0).length,1)
 assert.ok(g.turn())
 kill(g,a.insert(card(80),1))
 assert.ok(g.turn())
 assert.deepEqual(a.row(0).slice(1).map(i=>a.card(i).name),[card(80).name,card(80).name])
})
test('a bounced creature is absent, secondary lethal damage is recorded exactly once',()=>{
 const g=new Match([]),a=g.arena
 g.reset(2,0,1)
 const rows=[a.row(0),a.row(1)]
 const [first,second]=rows[0]
 assert.equal(withdraw(g,first,0,rows),1)
 g.states.grant(second,{rattle:{kind:'random',damage:99}})
 g.random=()=>0
 a.hurt(second,99)
 const q=new Aftermath(g,rows)
 assert.equal(g.graveyard.length,1)
 q.advance(g,3000)
 assert.deepEqual(g.graveyard.map(x=>x.owner),[a.ownHero,a.enemyHero])
})
