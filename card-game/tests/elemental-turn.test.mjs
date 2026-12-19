import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {applyBurn} from '../src/arena/burning.ts'
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),originals)
function duel(hp,empty=true){
 const g=new Match([]),a=g.arena
 const first=Array(empty?4:10).fill(card(26))
 g.startDuel(first,Array(10).fill(card(41)),()=>0,['college','college'])
 const hero=a.ownHero
 a.hurtHero(hero,30-hp)
 g.hand.setMana(10)
 assert.ok(g.cast(1))
 assert.ok(g.turn())
 g.layout(390,844,read(null,'phone'))
 return {g,a,hero}
}
test('026 · fatigue reveals on the new turn before burn, protection expires with freeze',()=>{
 const {g,a,hero}=duel(9)
 g.states.freeze(hero)
 applyBurn(g,[hero],3)
 assert.ok(g.turn())
 assert.equal(a.shown[hero],8)
 assert.equal(g.states.get(hero).burn,2)
 assert.ok(g.states.get(hero).damageGuard&&g.states.get(hero).freeze)
 const [now,previous]=g.history.sections()
 assert.match(now.title,/Ход 3.*усталость −1/)
 assert.match(now.lines[0],/Криокапсула/)
 assert.match(now.lines[1],/горение 3 · урон 0/)
 assert.doesNotMatch(previous.lines.join(' '),/Криокапсула/)
 assert.ok(g.turn())
 assert.ok(!g.states.get(hero).damageGuard&&!g.states.get(hero).freeze)
 assert.ok(g.turn())
 assert.equal(a.shown[hero],4)
})
test('026 · armor absorbs fatigue and a nonlethal burn reveals once without consuming freeze',()=>{
 const {g,a,hero}=duel(10)
 g.states.grant(hero,{armor:1,freeze:true})
 applyBurn(g,[hero],2)
 assert.ok(g.turn())
 assert.equal(a.shown[hero],8)
 assert.equal(g.secrets.count(hero),0)
 const lines=g.history.sections()[0].lines
 assert.match(lines[0],/горение 2 · урон 2/)
 assert.match(lines[1],/Криокапсула/)
 assert.equal(g.states.get(hero).armor,0)
 assert.equal(g.states.get(hero).burn,1)
 assert.ok(g.states.get(hero).freeze)
 g.layout(1366,768,read(null,'desktop'))
 g.hand.setMana(10)
 assert.ok(g.usePower(hero))
 g.advance(5000)
 assert.equal(a.shown[hero],8)
 assert.equal(g.log.filter(line=>line.includes('Криокапсула')).length,1)
})
test('026 · a lethal tick does not reveal, a shielded tick still decays',()=>{
 for(const divine of [true,false]){
  const {g,a,hero}=duel(3,false)
  g.states.grant(hero,{divine,freeze:true})
  applyBurn(g,[hero],3)
  assert.ok(g.turn())
  assert.equal(a.shown[hero],divine?3:0)
  assert.equal(g.secrets.count(hero),1)
  assert.equal(g.states.get(hero).burn,divine?2:undefined)
  assert.ok(!g.states.get(hero).divine)
  assert.equal(a.closed,!divine)
 }
})
test('027 · freezing a burning survivor does not cancel the next tick or thaw it early',()=>{
 const {g,a}=duel(24,false)
 const id=a.insert(card(76),0)
 applyBurn(g,[id],1)
 assert.ok(g.turn())
 g.layout(1366,768,read(null,'desktop'))
 g.hand.setMana(10)
 const spell=g.hand.add(card(27))
 assert.ok(spell&&g.cast(g.hand.cards.at(-1).id))
 g.advance(5000)
 assert.ok(g.states.get(id).freeze)
 const hp=a.shown[id]
 assert.ok(g.turn())
 assert.equal(a.shown[id],hp-1)
 assert.ok(g.states.get(id).freeze)
 assert.equal(g.canAttack(id),false)
 assert.ok(g.turn())
 assert.ok(!g.states.get(id).freeze)
})
test('practice power follows the selector but cannot reset its charge or pay for zero healing',()=>{
 const g=new Match([]),a=g.arena
 g.practiceHome='arcanum'
 assert.equal(g.usePower(a.ownHero),false)
 assert.equal(g.hand.mana,6)
 g.practiceHome='legions'
 assert.ok(g.usePower())
 assert.equal(g.states.get(a.ownHero).armor,6)
 g.practiceHome='college'
 assert.ok(!g.usePower(a.enemyHero))
 assert.ok(g.turn()&&!g.usePower(a.enemyHero)&&g.turn())
 g.layout(390,844,read(null,'phone'))
 assert.ok(g.usePower(a.enemyHero))
 g.advance(5000)
 assert.equal(a.shown[a.enemyHero],23)
})
