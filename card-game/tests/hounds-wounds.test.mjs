import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cryChoice,cryTargets} from '../src/arena/battlecry.ts'

const pool=discoveryCatalog({})
const [trail,hunter]=['VB2-002','VB2-005'].map(id=>pool.find(c=>c.releaseId===id))
function duel(){
  const g=new Match(pool)
  const deck=[...pool.slice(10,35),hunter,hunter,trail,trail,hunter]
  g.startDuel(deck,deck,()=>.9999)
  for(let i=0;i<8;i++)assert.ok(g.turn())
  layout(g)
  return g
}
function layout(g){
  const b=g.layout(390,844,read(null,'phone'))
  g.motion.place(g.hand.cards,b.hand,b.cards)
  return b
}
function drop(g){
  const b=layout(g),p=g.field.expanded()[0]
  assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
  layout(g)
  g.play.advance(3000)
  g.advance(1)
}
test('Hounds · release metadata, conditional damage and targeting prompt',()=>{
  for(const c of [trail,hunter])assert.deepEqual([c.faction,c.archetype,c.rarity],['legions','hounds','common'])
  assert.deepEqual([trail.name,trail.kind,trail.cost],['Кровавый след','spell',1])
  assert.deepEqual([hunter.name,hunter.kind,hunter.cost,hunter.attack,hunter.health],['Охотник за головами','creature',3,3,3])
  assert.match(trail.description,/3 урона.*1 урон\./)
  assert.match(hunter.description,/2 урона раненому противнику/)
  assert.match(cryChoice(hunter).prompt,/раненому противнику/)
})
test('Hounds · fresh wound opens cry, cancel and retry, one hit after contact',()=>{
  const g=duel(),a=g.arena,to=a.enemyHero
  assert.deepEqual(cryTargets(g,hunter),[])
  assert.ok(g.cast(2,to))
  assert.equal(a.shown[to],30)
  g.advance(3000)
  assert.equal(a.shown[to],29)
  assert.deepEqual(cryTargets(g,hunter),[to])
  drop(g)
  assert.ok(g.cancelCry())
  assert.equal(g.hand.mana,4)
  assert.equal(a.row(0).length,0)
  drop(g)
  assert.ok(!g.chooseCry(a.ownHero))
  assert.ok(g.chooseCry(to))
  assert.equal(a.shown[to],29)
  assert.equal(g.hand.mana,1)
  g.advance(3000)
  assert.equal(a.shown[to],27)
  assert.equal(a.row(0).length,1)
  layout(g)
  assert.ok(g.cast(3,to))
  g.advance(3000)
  assert.equal(a.shown[to],24)
})
test('Hounds · armor loss alone does not unlock cry, creature still enters',()=>{
  const g=duel(),a=g.arena
  g.states.grant(a.enemyHero,{armor:1})
  assert.ok(g.cast(2,a.enemyHero))
  g.advance(3000)
  assert.equal(a.shown[a.enemyHero],30)
  assert.equal(g.states.get(a.enemyHero).armor,0)
  drop(g)
  assert.equal(g.choosing,undefined)
  assert.equal(a.row(0).length,1)
  assert.equal(g.hand.mana,1)
})
test('Hounds · spell immunity, healing, side and spell power on wounded units',()=>{
  const g=duel(),a=g.arena
  const ally=a.insert(hunter,0)
  a.hurt(ally,1)
  assert.ok(g.turn())
  layout(g)
  const enemy=a.row(1)[0]
  g.states.grant(enemy,{ward:true})
  assert.ok(!g.cast(2,enemy))
  assert.deepEqual(cryTargets(g,hunter),[enemy])
  a.heal(enemy,1)
  assert.deepEqual(cryTargets(g,hunter),[])
  g.states.grant(enemy,{ward:false})
  const friend=a.insert(hunter,0)
  g.states.grant(friend,{spellPower:1})
  layout(g)
  assert.ok(g.cast(2,friend))
  g.advance(3000)
  assert.equal(a.shown[friend],1)
  assert.deepEqual(cryTargets(g,hunter),[])
  a.hurt(enemy,1)
  drop(g)
  assert.ok(g.chooseCry(enemy))
  g.advance(3000)
  assert.ok(!a.row(1).includes(enemy))
})
test('Hounds · divine shield blocks first wound, spell power never boosts cry',()=>{
  const g=duel(),a=g.arena,to=a.enemyHero
  const friend=a.insert(hunter,0)
  g.states.grant(friend,{spellPower:1})
  g.states.grant(to,{divine:true})
  layout(g)
  assert.ok(g.cast(2,to))
  g.advance(3000)
  assert.equal(a.shown[to],30)
  assert.deepEqual(cryTargets(g,hunter),[])
  layout(g)
  assert.ok(g.cast(3,to))
  g.advance(3000)
  assert.equal(a.shown[to],28)
  drop(g)
  assert.ok(g.chooseCry(to))
  g.advance(3000)
  assert.equal(a.shown[to],26)
  assert.equal(g.hand.mana,0)
})
