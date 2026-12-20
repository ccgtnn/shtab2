import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {actions,execute,layout,observe,settle} from '../src/ai/simulator.ts'
import {placeCreated} from '../src/arena/creation.ts'
import {accepts} from '../src/arena/targets.ts'
import {editedCard} from '../src/domain/edits.ts'
import {second} from '../src/release/second.ts'
import {heroFace} from '../src/shared/heroFace.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {playDecks,releaseDecks} from '../src/release/duelDecks.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {checkDeck} from '../src/domain/deckBuilder.ts'

const card=n=>editedCard('VB-B2000'+(100+n),second.edits)
function game(n){
  const g=new Match([])
  const deck=Array(20).fill(card(n))
  g.startDuel(deck,deck,()=>0)
  g.hand.setMana(10)
  layout(g)
  return g
}
function play(g,to=-1){
  const id=g.hand.cards[0].id
  const b=layout(g),move=actions(g).find(x=>x.id===id&&x.to===to)
  assert.ok(move)
  assert.ok(execute(g,move,b))
  assert.ok(settle(g,move))
}
test('Parade applies before summons, with zero to seven occupied slots',()=>{
  for(const count of [0,2,6,7]){
    const g=game(6),a=g.arena
    for(let i=0;i<count;i++)placeCreated(g,card(9),true)
    play(g)
    assert.equal(a.row(0).length,Math.min(7,count+3))
    a.row(0).forEach((id,i)=>{
      const n=i<count?2:1
      assert.deepEqual([a.power(id),a.shown[id]],[n,n])
    })
  }
})
test('Hector grants soldiers health and rush, never charge, lost on silence',()=>{
  const g=game(8),a=g.arena
  const enemy=placeCreated(g,card(13),true)
  a.takeControl(enemy,1)
  g.justSummoned.delete(enemy)
  play(g)
  const [source,...troops]=a.row(0)
  assert.equal(troops.length,3)
  for(const id of troops){
    assert.deepEqual([a.power(id),a.shown[id]],[2,2])
    assert.ok(g.canAttack(id)&&accepts(g,'attack',enemy,id))
    assert.ok(!accepts(g,'attack',a.enemyHero,id))
  }
  a.hurt(troops[0],1)
  g.states.silence(source)
  for(const id of troops){
    assert.deepEqual([a.power(id),a.shown[id],g.canAttack(id)],[1,1,false])
  }
})
test('Decree resets personal attack only and draws once',()=>{
  const g=game(17),a=g.arena
  assert.ok(g.usePower()&&settle(g))
  const id=a.row(0)[0],banner=placeCreated(g,card(3),true)
  g.states.boost(id,4)
  g.states.modify([id],{action:'groupStats',target:'allUnits',attack:2,health:2,duration:'board'},a.ownHero)
  const size=g.hand.cards.length
  play(g,id)
  assert.deepEqual([a.power(id),a.shown[id],g.hand.cards.length],[2,3,size])
  g.states.silence(banner)
  assert.equal(a.power(id),1)
  assert.ok(g.turn())
  assert.equal(a.power(id),1)
})
test('Vaccination heals characters but buffs only creatures, even at full HP',()=>{
  for(const hero of [true,false])for(const wound of [0,6]){
    const g=game(18),a=g.arena
    const id=hero?a.ownHero:placeCreated(g,card(16),true)
    const max=a.maxHealth(id)
    if(wound)a.hurt(id,wound)
    play(g,id)
    assert.equal(a.maxHealth(id),max+Number(!hero))
    assert.equal(a.shown[id],a.maxHealth(id)-Number(!!wound))
    assert.equal(a.power(id),hero?0:6)
  }
})
test('Bombardment hits enemy hero even alone and respects divine shields',()=>{
  for(const units of [false,true]){
    const g=game(19),a=g.arena
    const ally=placeCreated(g,card(13),true)
    const enemies=units?[13,9].map(n=>placeCreated(g,card(n),true)):[]
    for(const id of enemies)a.takeControl(id,1)
    const hp=a.shown[a.enemyHero]
    play(g)
    assert.equal(a.shown[a.enemyHero],hp-2)
    assert.equal(a.shown[ally],4)
    if(units){
      assert.equal(a.shown[enemies[0]],2)
      assert.equal(g.states.get(enemies[1]).divine,false)
    }
  }
})
test('Kron power costs two once per turn, respects capacity and works in AI simulation',()=>{
  const g=game(9),a=g.arena
  assert.equal(heroFace(g.player,0),'vb2-sun-21')
  const bot=observe(g)
  assert.ok(actions(bot).some(x=>x.kind==='power'&&x.to===-1))
  assert.ok(bot.usePower())
  assert.equal(a.row(0).length,0)
  assert.ok(g.usePower()&&settle(g))
  const id=a.row(0)[0]
  assert.equal(a.card(id).art,'vb2-sun-23')
  assert.equal(g.canAttack(id),false)
  assert.equal(g.hand.mana,8)
  assert.equal(g.usePower(),false)
  assert.ok(g.turn())
  g.hand.setMana(5)
  for(let i=0;i<7;i++)placeCreated(g,card(9),true)
  assert.ok(!g.usePower())
  assert.equal(g.hand.mana,5)
  assert.ok(!g.player.powerUsed)
})


test('Sun templates are legal and preserve the six existing decks',()=>{
  const pool=discoveryCatalog({}),all=playDecks(pool)
  assert.deepEqual(all.slice(0,6),releaseDecks(pool))
  const sun=all.filter(d=>d.faction==='sun')
  assert.deepEqual(sun.map(d=>d.id),['machine','fanatics'])
  for(const d of sun)assert.ok(checkDeck({...d,ids:d.cards.map(c=>c.cardId)},pool).ready)
  assert.equal(new Set(sun.flatMap(d=>d.cards.filter(c=>c.faction==='sun'))).size,20)
})
test('Editor rejects invalid auras, hero attack changes and unsupported summon bonuses',()=>{
  for(const [n,mutate] of [
    [8,r=>r.auras[0].rush=1],[8,r=>r.auras[0].health=-1],
    [17,r=>r.effects[0].steps[0].target='chosenCharacter'],
    [6,r=>r.effects[0].steps[0].zone='hand'],
    [1,r=>r.effects[0].steps[0].beforeBuff=1]
  ]){
    const r=structuredClone(card(n).recipe)
    mutate(r)
    assert.ok(!validRecipe(r))
  }
})

test('Transferred Hector buffs only his current side, losing the aura on death',()=>{
  const g=game(8),a=g.arena
  const h=placeCreated(g,card(8),true)
  const ally=placeCreated(g,card(1).abilities.rattle.card,true)
  const rival=placeCreated(g,card(1).abilities.rattle.card,true)
  assert.ok(a.takeControl(rival,1))
  assert.deepEqual([a.shown[ally],a.shown[rival]],[2,1])
  assert.ok(a.takeControl(h,1))
  assert.deepEqual([a.shown[ally],a.shown[rival]],[1,2])
  assert.ok(a.effective(rival).rush&&!a.effective(ally).rush)
  a.destroy(h)
  assert.equal(a.shown[rival],1)
  assert.ok(!a.effective(rival).rush)
})

test('Decree survives turn end, accepts later bonuses and is removed by silence',()=>{
  const g=game(17),a=g.arena
  const id=placeCreated(g,card(13),true)
  play(g,id)
  assert.equal(a.power(id),1)
  g.states.boost(id,2)
  assert.equal(a.power(id),3)
  assert.ok(g.turn())
  assert.equal(a.power(id),1)
  g.states.silence(id)
  assert.equal(a.power(id),2)
})
