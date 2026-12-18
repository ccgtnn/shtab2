import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {powerBlock,powerFor} from '../src/arena/heroPower.ts'
import {homes} from '../src/release/decks.ts'
const deck=Array(30).fill({kind:'creature',name:'Тест',art:'06',cost:1,health:3,attack:1})
function setup(home='college'){
  const g=new Match(deck)
  g.practiceHome=home
  g.layout(390,844,read(null,'phone'))
  return g
}
test('release powers follow seats even in all-neutral decks, refresh per turn and reset on rematch',()=>{
  assert.ok(homes.every(powerFor))
  const g=setup()
  g.startDuel(deck,deck,['legions','college'])
  const a=g.arena,first=a.ownHero
  assert.equal(g.power.kind,'armor')
  assert.equal(g.usePower(),false)
  assert.ok(g.turn()&&g.turn())
  assert.ok(!g.usePower(first))
  assert.ok(g.usePower())
  assert.equal(g.hand.mana,0)
  assert.equal(g.states.get(first).armor,2)
  g.hand.setMana(5)
  assert.ok(!g.usePower())
  assert.equal(g.hand.mana,5)
  assert.ok(g.turn())
  g.layout(1366,768,read(null,'desktop'))
  assert.equal(g.power.kind,'damage')
  assert.ok(g.usePower(first))
  assert.ok(!g.turn())
  g.advance(5000)
  assert.equal(g.states.get(first).armor,1)
  assert.equal(a.shown[first],30)
  assert.ok(g.turn()&&g.usePower())
  assert.equal(g.states.get(first).armor,3)
  g.startDuel(deck,deck,['arcanum','legions'])
  assert.ok(!g.powerUsed)
  assert.equal(g.power.kind,'heal')
})
test('hero damage ignores spell power, leaves hand and play history intact, respects stealth',()=>{
  const g=setup(),a=g.arena,id=a.row(1)[0],hp=a.shown[id]
  g.states.grant(a.row(0)[0],{spellPower:4})
  g.states.grant(id,{cloak:true})
  assert.ok(!g.usePower(id)&&!g.usePower(-1)&&!g.usePower(555))
  assert.equal(g.hand.mana,6)
  g.states.grant(id,{cloak:false})
  assert.ok(g.usePower(id))
  assert.equal(g.hand.mana,4)
  assert.equal(g.hand.cards.length,10)
  assert.equal(a.shown[id],hp)
  g.advance(5000)
  assert.equal(a.shown[id],hp-1)
  assert.equal(g.played.length,0)
  assert.match(g.log.join(' '),/Разряд стихий/)
  assert.ok(!g.usePower(id))
})
test('damage can finish a match and cannot be used after defeat or on enemy turn',()=>{
  const g=setup(),a=g.arena
  assert.ok(g.turn()&&!g.usePower(a.ownHero)&&g.turn())
  a.hurtHero(a.enemyHero,a.shown[a.enemyHero]-1)
  assert.ok(g.usePower(a.enemyHero))
  g.advance(5000)
  assert.ok(a.closed)
  assert.ok(!g.usePower(a.ownHero))
})
test('healing clamps to missing HP, activates unit healing hooks, rejects full health without payment',()=>{
  const g=setup('arcanum'),a=g.arena,id=a.row(0)[0]
  assert.match(powerBlock(g),/раненых/)
  a.hurt(id,1)
  const calls=[]
  a.onUnitHeal=(...args)=>calls.push(args)
  a.onFullHeal=id=>calls.push([id])
  assert.ok(!g.usePower(a.ownHero))
  assert.equal(g.hand.mana,6)
  assert.ok(g.usePower(id))
  assert.deepEqual(calls,[[id,1],[id]])
  assert.equal(g.hand.mana,4)
  assert.ok(g.turn()&&g.turn())
  a.hurtHero(a.ownHero,3)
  assert.ok(g.usePower(a.ownHero))
  assert.equal(a.shown[a.ownHero],a.maxHealth(a.ownHero)-1)
})
test('switching a practice power does not give an extra use or an extra attack',()=>{
  const g=setup(),a=g.arena,id=a.row(0)[0]
  assert.ok(g.usePower(id))
  g.advance(5000)
  assert.equal(a.shown[id],a.maxHealth(id)-1)
  g.practiceHome='legions'
  assert.ok(!g.usePower())
  assert.ok(g.turn()&&g.turn()&&g.usePower())
  assert.equal(g.states.get(a.ownHero).armor,6)
  assert.equal(g.canAttack(a.ownHero),false)
})
test('divine protection absorbs damage, a lethal pulse removes the target through the battle clock',()=>{
  const g=setup(),a=g.arena,id=a.row(1)[0]
  a.hurt(id,a.shown[id]-1)
  g.states.grant(id,{divine:true})
  assert.ok(g.usePower(id))
  g.advance(5000)
  assert.equal(a.shown[id],1)
  assert.ok(!g.states.get(id).divine)
  assert.ok(g.turn()&&g.turn()&&g.usePower(id))
  g.advance(5000)
  assert.ok(!a.row(1).includes(id))
  assert.ok(g.needsLayout)
})
