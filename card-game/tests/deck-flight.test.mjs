import test from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/domain/duel.ts'
import {Match} from '../src/arena/match.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {editedCard,readEdits,duplicate} from '../src/domain/edits.ts'
import {validCreation} from '../src/domain/effects/creation.ts'
import {deckPose} from '../src/animation/deckFlight.ts'
import {nextElapsed} from '../src/animation/cardExit.ts'
import {withDefaults} from '../src/domain/fxSettings.ts'
import {read} from '../src/arena/layout.ts'

const action={action:'create',target:'free',zone:'board',amount:2,deck:true}
function recipe(n){
 const e=structuredClone(prototypeFor(cards[n-1]))
 e.recipe.effects[0].steps=[action]
 const id='VB-12345678'
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
const c=editedCard('eyra',{}),spell=editedCard('fireball',{})
test('Deck summon takes the top creature without disturbing skipped cards or drawing fatigue',()=>{
 const p=new Player(0,[spell,c,spell],()=>.99,()=>0)
 assert.equal(p.takeCreature(),c)
 assert.deepEqual(p.deckSnapshot(),[spell,spell])
 assert.equal(p.takeCreature(),undefined)
 assert.equal(p.fatigue,0)
 assert.equal(p.hand.cards.length,0)
 assert.ok(validCreation(action))
 for(const change of [{amount:8},{zone:'hand'},{deck:false},{token:{}}])assert.ok(!validCreation({...action,...change}))
})
for(const size of [0,6,7])test('Deck to board resolves and burns overflow with '+size+' occupied slots',()=>{
 const g=new Match([recipe(6),c,c,spell])
 g.reset(size,1,2)
 const events=[]
 g.onDeckArrival=(card,owner,id)=>events.push(id)
 assert.equal(g.cast(1),true)
 assert.equal(g.arena.row(0).length,Math.min(7,size+2))
 assert.equal(g.player.remaining,1)
 assert.equal(events.length,2)
 assert.deepEqual(events.filter(x=>x!==undefined),g.arena.row(0).slice(size))
 assert.equal(g.graveyard.length,0)
 assert.equal(g.played.length,1)
 assert.equal(g.hand.cards.length,0)
})
test('Battlecry recruits to the right edge, not directly after the source',()=>{
 const g=new Match([recipe(4),c,c])
 g.reset(2,1,1)
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 const p=g.field.expanded()[0]
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 g.layout(390,844,read(null,'phone'));g.play.advance(5000);g.advance(1)
 assert.equal(g.arena.row(0).length,5)
 assert.equal(g.arena.card(g.arena.row(0).at(-1)),c)
})
test('Flight banks on the right and lands exactly on desktop and phone slots',()=>{
 for(const w of [390,1440]){
  const a={x:28,y:610,r:18},b={x:160,y:390,r:40}
  const p=deckPose(a,b,w,false,'arc',.42)
  assert.ok(p.x>w*.8)
  assert.deepEqual(deckPose(a,b,w,false,'arc',1),{...b,angle:0})
 }
})
test('Timing survives duplication and the shared clock preserves surplus time',()=>{
 const motion={liftMs:500,holdMs:600,leaveMs:800}
 const edits=readEdits(JSON.stringify({version:2,cards:{eyra:{motion}}}))
 assert.deepEqual(duplicate('eyra',edits).motion,motion)
 const active=withDefaults(editedCard('eyra',edits),{motion:{holdMs:0,deckMode:'arc'},deathFx:{visual:'C'}})
 assert.equal(active.profile.motion.holdMs,600)
 assert.equal(active.profile.motion.deckMode,'arc')
 assert.equal(active.profile.deathFx.visual,'C')
 const a={unit:{card:active},elapsed:-600,variant:'G',duration:820}
 assert.equal(nextElapsed(a,500),-100)
 assert.equal(nextElapsed(a,1500),305)
 for(const bad of [{holdMs:2000},{leaveMs:0},{deckMode:'prototype'},{unknown:1}])
  assert.throws(()=>readEdits(JSON.stringify({version:2,cards:{eyra:{motion:bad}}})))
})
