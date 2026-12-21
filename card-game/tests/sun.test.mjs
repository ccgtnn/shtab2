import test from 'node:test'
import assert from 'node:assert/strict'
import {secondCatalog} from '../src/domain/release2.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {actions,execute,layout,settle} from '../src/ai/simulator.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {Match} from '../src/arena/match.ts'
import {Aftermath} from '../src/arena/aftermath.ts'
import {read} from '../src/arena/layout.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {second} from '../src/release/second.ts'
import {validOperations} from '../src/domain/effects/sequence.ts'

const card=n=>editedCard('VB-B2000'+(100+n),second.edits)
function setup(n){
  const g=new Match([card(n)])
  g.reset(0,1,0)
  g.hand.setMana(10)
  g.random=()=>0
  return g
}
test('Sun balance keeps Blade at four mana and Parade at five',()=>{
  assert.equal(card(12).cost,4)
  assert.equal(card(6).cost,5)
})
test('Sun mana costs for Mercy, Approval, Guard and Bombardment',()=>{
  assert.deepEqual([10,14,15,19].map(n=>card(n).cost),[2,5,6,5])
})
test('Sun recipes survive editor save and keep their release art',()=>{
  assert.deepEqual(readEdits(JSON.stringify({version:2,cards:second.edits})),second.edits)
  for(let n=9;n<=16;n++)assert.equal(card(n).art,'vb2-sun-'+String(n).padStart(2,'0'))
})
test('Shield and attack operations require a unit, shields cannot stack',()=>{
  for(const op of ['shield','attack']){
    for(const target of ['free','chosenCharacter'])assert.equal(validOperations(target,[{op,amount:1}]),false)
  }
  assert.equal(validOperations('chosenUnit',[{op:'shield',amount:2}]),false)
  for(const n of [10,14])for(const ally of [true,false]){
    const g=setup(n),a=g.arena,id=a.insert(card(9),0)
    g.states.grant(id,card(9).abilities)
    if(!ally)assert.ok(a.takeControl(id,1))
    assert.ok(!g.cast(1,a.ownHero))
    assert.ok(g.cast(1,id))
    assert.equal(a.power(id),n===10?3:5)
    assert.equal(a.shown[id],n===10?1:5)
    g.states.absorb(id,g.states.damage(id,1,a.shown[id]))
    assert.equal(g.states.get(id).divine,false)
    g.states.silence(id)
    assert.equal(a.power(id),1)
  }
})
test('Guard selects a surviving ally on either side unless silenced',()=>{
  for(const ally of [true,false])for(const silent of [true,false]){
    const g=setup(15),a=g.arena,id=a.insert(card(15),0)
    const friend=a.insert(card(13),0),enemy=a.insert(card(13),0)
    for(const unit of ally?[enemy]:[id,friend])assert.ok(a.takeControl(unit,1))
    g.states.grant(id,card(15).abilities)
    if(silent)g.states.silence(id)
    const rows=[a.row(0),a.row(1)]
    a.destroy(id)
    new Aftermath(g,rows).advance(g,5000)
    assert.equal(!!g.states.get(friend).divine,!silent)
    assert.ok(!g.states.get(enemy).divine)
  }
})
test('Blade buffs one ally after hero contact',()=>{
  const g=setup(12),a=g.arena
  const ids=[a.insert(card(9),0,true),a.insert(card(9),1,true)]
  g.layout(390,844,read(null,'phone'))
  assert.ok(g.equip(1))
  assert.ok(g.attack(a.ownHero,a.enemyHero))
  g.advance(4000)
  assert.deepEqual(ids.map(id=>[a.power(id),a.shown[id]]),[[2,2],[1,1]])
})


test('Bot can pay and resolve every activated Sun card through normal arena commands',()=>{
  for(const edit of Object.values(second.edits).filter(x=>x.faction==='sun')){
    const n=Number(edit.releaseId.slice(-3))-100
    const g=setup(n)
    placeCreated(g,card(15),true)
    layout(g)
    const move=actions(g).find(x=>x.id===1&&x.kind!=='attack')
    assert.ok(move,edit.name)
    assert.ok(execute(g,move,layout(g)),edit.name)
    assert.ok(settle(g,move),edit.name)
    assert.equal(g.hand.mana,10-edit.cost,edit.name)
  }
})

test('Banner affects only soldiers, including new summons, and disappears on silence',()=>{
  const g=setup(2),a=g.arena
  const banner=placeCreated(g,card(3),true)
  const other=placeCreated(g,card(9),true)
  assert.ok(g.cast(1))
  assert.equal(a.power(other),1)
  const troops=a.row(0).slice(2)
  assert.equal(troops.length,2)
  for(const id of troops){
    assert.equal(a.card(id).art,'vb2-sun-23')
    assert.equal(a.power(id),2)
    assert.equal(g.canAttack(id),false)
  }
  g.states.silence(banner)
  assert.deepEqual(troops.map(id=>a.power(id)),[1,1])
})

test('Recruit and capsule spawn only up to row capacity, barracks use owner turn end',()=>{
  for(const [n,count] of [[1,1],[5,3],[5,1]]){
    const g=setup(n),a=g.arena
    const id=placeCreated(g,card(n),true)
    if(n===5&&count===1)for(let i=0;i<6;i++)placeCreated(g,card(9),true)
    const rows=[a.row(0),a.row(1)]
    a.destroy(id)
    new Aftermath(g,rows).advance(g,5000)
    assert.equal(a.row(0).filter(x=>a.card(x).tribe==='soldier').length,count)
  }
  const g=setup(7),a=g.arena
  g.startDuel(Array(15).fill(card(9)),Array(15).fill(card(9)))
  placeCreated(g,card(7),true)
  assert.ok(g.turn())
  assert.equal(a.row(1).length,3)
  assert.ok(settle(g))
  assert.ok(g.turn())
  assert.equal(a.row(0).length,3)
})

test('Sun catalogue exactly matches activated slots, printed stats and discovery pool',()=>{
  const slots=Array.from({length:20},(_,i)=>i+1)
  const pool=discoveryCatalog({})
  for(const {row,id,releaseId} of secondCatalog.filter(x=>x.row[1]==='sun')){
    const [art,,,name,cost,stats]=row
    const active=slots.includes(Number(art.slice(-2)))
    assert.equal(second.active.has(art),active)
    const found=pool.filter(c=>c.cardId===id)
    assert.equal(found.length,Number(active))
    if(!active)continue
    const [c]=found
    assert.deepEqual([c.art,c.name,c.cost,c.releaseId],[art,name,cost,releaseId])
    if(stats)assert.equal(c.attack+'/'+(c.health??c.durability),stats)
  }
})

test('Paladin and Solarius respond to shield loss once per turn for restoration only',()=>{
  const g=setup(11),a=g.arena
  const paladin=placeCreated(g,card(11),true)
  placeCreated(g,card(16),true)
  for(const expected of [true,false]){
    g.states.absorb(paladin,g.states.damage(paladin,1,a.shown[paladin]))
    assert.equal(g.states.get(paladin).divine,expected)
  }
  assert.equal(a.power(paladin),4)
})
