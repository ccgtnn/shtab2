import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {cardText,abilities} from '../src/arena/inspect.ts'
import {applyGroup} from '../src/arena/groupStats.ts'

const group={action:'groupStats',target:'allUnits',attack:1,health:1,duration:'board'}
const allies={side:'ally',health:'any'}
function card(n,step,when='play'){
 const e=structuredClone(prototypeFor(cards[n-1])),id='VB-12345678'
 if(step)e.recipe.effects=[{when,steps:[step]}]
 return editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
}
function game(c=card(4),own=2,enemy=2){
 const g=new Match([c])
 g.reset(own,1,enemy)
 return g
}
function enter(g){
 const layout=()=>g.layout(390,844,read(null,'phone'))
 const b=layout(),p=g.field.expanded()[0]
 g.motion.place(g.hand.cards,b.hand,b.cards)
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 layout()
 g.play.advance(5000)
 g.advance(1)
}
const stats=(a,id)=>[a.power(id),a.shown[id],a.maxHealth(id)]
test('084 · other allies gain +1/+1 once, including wounded creatures, independently of source',()=>{
 const c=card(84),g=game(c),a=g.arena
 a.hurt(0,2)
 enter(g)
 const [source,id]=a.row(0)
 assert.deepEqual(stats(a,source),[4,5,5])
 assert.deepEqual(stats(a,id),[4,3,5])
 assert.deepEqual(stats(a,1),[6,7,7])
 assert.deepEqual(stats(a,a.row(1)[0]),[3,4,4])
 g.states.silence(source)
 assert.deepEqual(stats(a,id),[4,3,5])
 const late=a.insert(card(84),0)
 assert.deepEqual(stats(a,late),[4,5,5])
 assert.match(cardText(c),/остальным союзным существам \+1\/\+1/)
})
test('spell · filters match before applying changes, including masked and warded recipients',()=>{
 const c=card(6,{...group,attack:-3,health:-2,filter:{side:'enemy',health:'wounded',burning:true,limit:{stat:'attack',op:'max',value:3}}})
 const g=game(c),a=g.arena
 assert.ok(!g.cast(1))
 assert.equal(g.hand.mana,6)
 for(const id of [...a.row(0),...a.row(1)]){
  g.states.grant(id,{ward:true,cloak:true,burn:2,armor:4,divine:true})
  a.hurt(id,1)
 }
 assert.ok(!g.cast(1,0))
 assert.ok(g.cast(1))
 assert.equal(g.hand.mana,3)
 const [x,y]=a.row(1)
 assert.deepEqual(stats(a,x),[0,2,2])
 assert.deepEqual(stats(a,y),[5,5,6])
 assert.deepEqual(stats(a,0),[3,3,4])
 assert.equal(g.states.get(x).armor,4)
 assert.ok(g.states.get(x).divine)
 assert.equal(g.graveyard.length,0)
})
test('mixed signs and different durations are cleansed independently',()=>{
 const g=game(),a=g.arena
 const apply=patch=>applyGroup(g,{...group,...patch},a.ownHero)
 apply({attack:3,health:-2})
 apply({attack:-2,health:4,duration:'turn'})
 assert.deepEqual(stats(a,0),[4,6,6])
 g.states.cleanse(0,'buffs')
 assert.deepEqual(stats(a,0),[1,2,2])
 g.states.cleanse(1,'debuffs')
 assert.deepEqual(stats(a,1),[8,8,10])
 assert.ok(g.turn())
 assert.deepEqual(stats(a,0),[3,2,2])
 assert.deepEqual(stats(a,1),[8,6,6])
})
test('expiry follows the caster across duel turns, removal of a penalty never heals',()=>{
 const c=card(84),g=game()
 g.startDuel(Array(10).fill(c),Array(10).fill(c))
 const a=g.arena,id=a.insert(c,0)
 applyGroup(g,{...group,duration:'nextStart',attack:-20,health:-20},a.ownHero)
 assert.deepEqual(stats(a,id),[0,1,1])
 assert.ok(g.turn())
 assert.deepEqual(stats(a,id),[0,1,1])
 assert.ok(g.turn())
 assert.deepEqual(stats(a,id),[4,1,5])
})
test('neighbors and event owner are relative to the source, including enemy turn',()=>{
 const c=card(4,{...group,target:'neighbors',filter:allies,duration:'nextStart'},'turnStart')
 const g=game(),a=g.arena
 a.passBoard()
 const source=a.insert(c,1)
 a.passBoard()
 assert.ok(g.turn())
 const [l,,r]=a.row(1)
 assert.deepEqual(stats(a,l),[4,5,5])
 assert.deepEqual(stats(a,r),[6,7,7])
 assert.equal(a.power(source),c.attack)
 assert.equal(a.power(0),3)
 g.states.silence(source)
 assert.ok(g.turn()&&g.turn())
 assert.deepEqual(stats(a,l),[3,4,4])
})
test('silence and rebirth clear deltas, copies retain their printed numbers',()=>{
 const g=game(),a=g.arena
 applyGroup(g,{...group,attack:2,health:2},a.ownHero)
 assert.match(abilities(g.states.get(0)),/\+2\/\+2/)
 g.states.silence(0)
 assert.deepEqual(stats(a,0),[3,4,4])
 a.destroy(1)
 g.states.revive(1)
 a.revive(1)
 assert.deepEqual(stats(a,1),[5,1,6])
})
test('invalid deltas, target and event combinations cannot be imported',()=>{
 const r=structuredClone(card(6).recipe)
 for(const patch of [{attack:0,health:0},{attack:1.5},{attack:100},{health:-100},{duration:'match'},{target:'neighbors'},{target:'allOthers'},{amount:1},{filter:{side:'any'}}]){
  r.effects[0].steps=[{...group,...patch}]
  assert.ok(!validRecipe(r))
 }
 const creature=structuredClone(card(4).recipe)
 for(const when of ['turnEnd','death','selfDamaged']){
  creature.effects=[{when,steps:[{...group,duration:'turn'}]}]
  assert.ok(!validRecipe(creature))
 }
})
test('auras, copied stats and permanent deltas stay independent through dispel',()=>{
 const g=game(),a=g.arena
 const id=a.insert({...card(84),tribe:'void'},0)
 g.states.grant(id,{copiedHealth:4,copiedAttack:2})
 g.states.grant(0,{auras:[{kind:'void',attack:2,health:3}]})
 assert.deepEqual(stats(a,id),[4,7,7])
 for(let i=0;i<2;i++)applyGroup(g,{...group,filter:{...allies,tribe:'void'}},a.ownHero)
 assert.deepEqual(stats(a,id),[6,9,9])
 assert.equal(g.states.get(id).deltas.length,1)
 g.states.cleanse(id,'buffs')
 assert.deepEqual(stats(a,id),[6,8,8])
 g.states.silence(0)
 assert.deepEqual(stats(a,id),[4,5,5])
})
test('two steps re-evaluate a threshold and a spell event respects its frequency cap',()=>{
 const e=structuredClone(prototypeFor(cards[3])),id='VB-12345678'
 e.recipe.effects=[{when:'enter',steps:[group,{...group,filter:{...allies,limit:{stat:'attack',op:'min',value:4}}}]},
  {when:'spellCast',perTurn:1,steps:[{...group,health:0,duration:'turn',filter:allies}]}]
 const c=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
 const g=game(c),a=g.arena
 enter(g)
 assert.equal(a.power(0),5)
 for(let i=0;i<2;i++)g.reactions.emit(g,'spellCast',a.ownHero)
 assert.equal(a.power(0),6)
 assert.equal(a.power(a.row(1)[0]),4)
 g.states.endTurn(a.row(0))
 assert.equal(a.power(0),5)
})
