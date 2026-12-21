import {validRecipe} from '../src/domain/effects/validate.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {actions,execute,layout,settle,observe} from '../src/ai/simulator.ts'
import {playDecks} from '../src/release/duelDecks.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {checkDeck} from '../src/domain/deckBuilder.ts'
import {heroFace} from '../src/shared/heroFace.ts'

const pool=discoveryCatalog({})
const card=n=>pool.find(x=>x.cardId==='VB-B2000'+(180+n))
function game(n,tail=Array(10).fill(card(2))){
  const g=new Match([],100,pool)
  g.startDuel([...tail,...Array(4).fill(card(n))],Array(20).fill(card(2)),()=>.999)
  g.hand.setMana(10)
  g.random=()=>0
  layout(g)
  return g
}
function add(g,n,enemy=false){
  const id=placeCreated(g,typeof n==='number'?card(n):n,!enemy)
  g.justSummoned.delete(id)
  g.arena.spent.delete(id)
  layout(g)
  return id
}
function play(g,to=-1,id=g.hand.cards[0].id){
  const b=layout(g),move=actions(g).find(x=>x.id===id&&x.to===to)
  assert.ok(move&&execute(g,move,b)&&settle(g,move))
}
function extra(g,c,to=-1){
  assert.ok(g.hand.add(c))
  play(g,to,g.hand.cards.at(-1).id)
}
function trap(g,n){g.secrets.arm({owner:g.arena.enemyHero,card:card(n)})}
function mark(g,id){g.states.grant(id,{marked:true})}
function pass(g){assert.ok(g.turn()&&settle(g))}
test('Both decks cover all twenty slots, have draw targets and legal copies',()=>{
  const decks=playDecks(pool).filter(d=>d.faction==='flawless')
  assert.deepEqual(decks.map(d=>d.id),['tamers','trophies'])
  for(const d of decks){
    assert.ok(checkDeck({...d,ids:d.cards.map(c=>c.cardId)},pool).ready)
    assert.ok(d.cards.filter(c=>c.tribe==='beast').length>=4)
  }
  assert.equal(new Set(decks.flatMap(d=>d.cards.filter(c=>c.faction==='flawless'))).size,20)
})
test('Twin predators, charge and attack buffs require beasts and expire correctly',()=>{
  const g=game(4),a=g.arena
  add(g,2)
  play(g)
  const first=a.row(0)[1]
  assert.ok(!g.canAttack(first))
  extra(g,card(3))
  play(g)
  const [friend,,left,right,last]=a.row(0)
  assert.equal(a.card(left).art,'vb2-flawless-24')
  assert.ok(g.canAttack(last)&&!g.canAttack(right))
  g.hand.setMana(10)
  extra(g,card(5))
  assert.deepEqual([a.power(friend),a.power(right),a.power(last)],[2,3,5])
  pass(g)
  assert.equal(a.power(last),3)
})
test('Enchanter targets only a friendly beast and alpha excludes itself',()=>{
  const g=game(2),a=g.arena,beast=add(g,4),alpha=add(g,6)
  add(g,10);add(g,1,true)
  assert.deepEqual([a.power(alpha),a.power(beast),a.shown[beast]],[4,4,4])
  const choices=actions(g).filter(m=>m.id===1&&m.kind==='summon').map(m=>m.to)
  assert.deepEqual([...new Set(choices)],[beast,alpha])
  play(g,beast)
  g.states.silence(alpha)
  assert.deepEqual([a.power(beast),a.shown[beast]],[4,4])
})
test('Kaira recruits originals up to cap, no battlecry or payment for recruits',()=>{
  for(const occupied of [0,5,6]){
    const g=game(8,[card(1),card(4),card(7),card(10)]),a=g.arena
    for(let i=0;i<occupied;i++)add(g,2)
    play(g)
    const count=Math.min(2,6-occupied)
    assert.deepEqual([g.player.remaining,g.hand.mana,a.row(0).length],[4-count,3,occupied+1+count])
    assert.equal(g.played.length,1)
    for(const id of a.row(0).slice(occupied+1)){
      assert.ok(!g.canAttack(id))
      assert.equal(a.card(id).tribe,'beast')
    }
    assert.ok(g.player.deckSnapshot().includes(card(7)))
  }
})
test('Hunting grounds draws only beasts without replacement',()=>{
  const g=game(20,[1,4,7,9,10].map(card))
  play(g)
  assert.deepEqual(g.hand.cards.slice(-2).map(x=>x.card),[card(7),card(4)])
  play(g)
  assert.deepEqual(g.player.deckSnapshot(),[card(10),card(9)])
})
test('Mark applies once per positive hit before armor and can be cleansed or silenced',()=>{
  const g=game(9),a=g.arena,to=add(g,7,true),friend=add(g,4)
  assert.ok(!g.cast(1,friend)&&!g.cast(1,a.enemyHero))
  play(g,to)
  play(g,to)
  assert.equal(g.hand.cards.length,4)
  g.states.grant(to,{armor:1})
  assert.equal(g.states.damage(to,0,5).armor,0)
  assert.equal(g.states.damage(to,2,5).hp,2)
  g.states.cleanse(to,'debuffs')
  assert.ok(!g.states.get(to).marked)
  extra(g,card(10),to)
  assert.ok(g.states.get(to).marked)
  g.states.silence(to)
  assert.ok(!g.states.get(to).marked)
})
test('Marks amplify each combat hit, but not damage absorbed by divine shield',()=>{
  const g=game(9),a=g.arena,x=add(g,7),y=add(g,7,true)
  mark(g,x);mark(g,y)
  g.states.grant(y,{divine:true})
  assert.ok(g.attack(x,y)&&settle(g))
  assert.deepEqual([a.shown[x],a.shown[y]],[0,5])
  assert.equal(a.card(a.row(0)[0]).art,'vb2-flawless-25')
  assert.equal(a.row(0).length,2)
})
test('Collector draws once per turn on marked enemy death even in simultaneous waves',()=>{
  for(const silent of [false,true]){
    const g=game(15),a=g.arena,id=add(g,13)
    if(silent)g.states.silence(id)
    add(g,1,true);add(g,1,true)
    const big=add(g,7,true)
    play(g)
    assert.equal(a.shown[big],3)
    assert.deepEqual(a.row(1).filter(i=>i!==big).map(i=>a.card(i).art),['vb2-flawless-23','vb2-flawless-23'])
    play(g)
    assert.equal(g.hand.cards.length,silent?2:3)
    pass(g);pass(g)
    g.hand.setMana(10)
    play(g)
    assert.equal(g.hand.cards.length,silent?2:4)
  }
})
test('Crossbow repairs before break once per weapon, simulation does not spend real repair',()=>{
  const g=game(12),a=g.arena
  assert.ok(g.equip(1))
  g.gear.change(0,-1)
  const first=add(g,6,true)
  mark(g,first)
  const copy=observe(g)
  layout(copy)
  assert.ok(copy.attack(a.ownHero,first)&&settle(copy))
  assert.equal(copy.gear.slot(0).remaining,1)
  assert.ok(!g.gear.slot(0).trophyUsed)
  assert.ok(g.attack(a.ownHero,first)&&settle(g))
  assert.equal(g.gear.slot(0).remaining,1)
  pass(g);pass(g)
  const second=add(g,4,true)
  mark(g,second)
  assert.ok(g.attack(a.ownHero,second)&&settle(g))
  assert.equal(g.gear.slot(0),undefined)
})
test('Shooter requires a marked enemy and deals four, Veylor caps at five plus two from power',()=>{
  for(const n of [14,16]){
    const g=game(n),a=g.arena,to=add(g,7,true)
    add(g,1,true)
    mark(g,to)
    assert.deepEqual(actions(g).filter(m=>m.kind==='summon'&&m.id===1).map(m=>m.to),[to])
    g.states.boost(to,3)
    play(g,to)
    assert.equal(a.shown[to],n===14?1:0)
    assert.equal(heroFace(g.player,0),'vb2-flawless-21')
    assert.ok(g.usePower()&&settle(g)&&!g.usePower())
    assert.equal(a.shown[a.enemyHero],n===14?28:23)
  }
})
test('Bolt can hit either hero, finisher uses pre-hit wound state',()=>{
  const g=game(11),a=g.arena,id=add(g,7,true)
  play(g,a.ownHero);play(g,a.enemyHero)
  assert.deepEqual([a.shown[a.ownHero],a.shown[a.enemyHero]],[27,27])
  extra(g,card(17),id)
  assert.equal(a.shown[id],3)
  extra(g,card(17),id)
  assert.equal(a.shown[id],0)
})
test('Snare resolves before impact, including lethal, surviving attacker and deathrattle',()=>{
  for(const n of [1,7]){
    const g=game(9),a=g.arena,from=add(g,n)
    trap(g,18)
    assert.ok(g.attack(from,a.enemyHero)&&settle(g))
    assert.equal(a.shown[a.enemyHero],n===1?30:26)
    assert.equal(a.shown[from],n===1?0:1)
    assert.equal(g.secrets.count(a.enemyHero),0)
    if(n===1)assert.equal(a.card(a.row(0)[0]).art,'vb2-flawless-23')
  }
})
test('Ambush redirects to taunt beast, stays hidden on a full defending board',()=>{
  for(const full of [false,true]){
    const g=game(2),a=g.arena,from=add(g,2)
    if(full)for(let i=0;i<7;i++)add(g,2,true)
    trap(g,19)
    assert.ok(g.attack(from,a.enemyHero)&&settle(g))
    assert.equal(a.shown[a.enemyHero],full?28:30)
    assert.equal(g.secrets.count(a.enemyHero),full?1:0)
    if(!full){
      const [id]=a.row(1)
      assert.deepEqual([a.card(id).tribe,a.shown[id],g.states.get(id).taunt,a.shown[from]],['beast',1,true,0])
    }
  }
})
test('Hero attacks do not trigger either creature trap, lethal snare stops the next trap',()=>{
  const g=game(12),a=g.arena
  trap(g,18);trap(g,19)
  assert.ok(g.equip(1)&&g.attack(a.ownHero,a.enemyHero)&&settle(g))
  assert.equal(g.secrets.count(a.enemyHero),2)
  const id=add(g,2)
  assert.ok(g.attack(id,a.enemyHero)&&settle(g))
  assert.equal(g.secrets.count(a.enemyHero),1)
})
test('Editor rejects malformed choices and unrelated card types',()=>{
  for(const [n,bad] of [[8,{amount:8}],[8,{maxCost:-1}],[4,{tribe:'bad'}],[14,{amount:0}],[18,{damage:0}],[19,{template:'bad'}],[20,{kind:'spell'}]]){
    const recipe=structuredClone(card(n).recipe)
    Object.assign(recipe.effects[0].steps[0],bad)
    assert.equal(validRecipe(recipe),false)
  }
})
