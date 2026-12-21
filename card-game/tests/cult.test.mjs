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
const card=n=>pool.find(x=>x.cardId==='VB-B2000'+(160+n))
import {rewards,inserts} from '../src/release/bonuses.ts'
import {dealLoss} from '../src/arena/loss.ts'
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
test('Both legal Cult decks and guaranteed quest for either seat without additional draws',()=>{
  const decks=playDecks(pool).filter(d=>d.faction==='cult')
  assert.deepEqual(decks.map(d=>d.id),['awakening','ritual'])
  assert.deepEqual(decks[0].cards.slice(-7).map(c=>c.cardId.slice(-3)),['065','071','173','173','081','084','088'])
  for(const d of decks)assert.ok(checkDeck({...d,ids:d.cards.map(c=>c.cardId)},pool).ready)
  for(const seed of [0,.33,.999]){
    const g=new Match([],100,pool),list=decks[0].cards
    g.startDuel(list,list,()=>seed)
    for(const p of g.duel.players){
      assert.equal(p.hand.cards[0].card,card(1))
      assert.equal(p.hand.cards.length,4+p.seat)
      assert.equal(p.remaining,26)
    }
  }
  for(const c of [...Object.values(rewards),...Object.values(inserts)]){
    assert.ok(validRecipe(c.recipe))
    assert.ok(!pool.some(x=>x.art===c.art))
  }
})
test('Quest counts hand, spell and death summons, ignores earlier and opposing units, grants a single reward',()=>{
  const g=game(1),a=g.arena,h=a.ownHero
  add(g,4)
  play(g)
  assert.ok(!g.cast(g.hand.cards[0].id))
  add(g,6,true)
  assert.equal(g.quests.get(h).progress,0)
  extra(g,card(4))
  extra(g,card(5))
  const student=add(g,2)
  extra(g,card(10),student)
  assert.equal(g.quests.get(h).progress,4)
  assert.equal(a.card(a.row(0).at(-1)).art,'vb2-cult-23')
  const copy=observe(g)
  add(copy,13)
  assert.equal(g.quests.get(h).progress,4)
  assert.equal(copy.quests.get(h).progress,5)
  g.hand.setMana(10)
  extra(g,card(20))
  assert.equal(g.quests.get(h).progress,4)
  add(g,13)
  assert.equal(g.quests.get(h).progress,5)
  add(g,13)
  assert.equal(g.quests.get(h),undefined)
  add(g,13)
  assert.equal(g.quests.get(h),undefined)
  assert.equal(g.hand.cards.filter(x=>x.card.art===rewards.sleeper.art).length,1)
})
test('Sleeper destroys others on entry and damages enemies at end of owner turn unless silenced',()=>{
  for(const silent of [true,false]){
    const g=game(2),a=g.arena,h=a.enemyHero
    add(g,4);add(g,6,true)
    extra(g,rewards.sleeper)
    assert.equal(g.graveyard.length,2)
    const [id]=a.row(0)
    assert.deepEqual([a.shown[id],a.power(id)],[15,15])
    const foe=add(g,15,true),ally=add(g,4)
    add(g,2,true)
    if(silent)g.states.silence(id)
    assert.ok(g.turn()&&settle(g))
    assert.deepEqual([a.shown[foe],a.shown[h],a.shown[ally]],[silent?8:3,silent?30:25,4])
    assert.equal(a.card(a.row(0).at(-1)).art,silent?card(2).art:'vb2-cult-23')
  }
})
test('Herald observes only friendly tentacles and silence stops its healing',()=>{
  const g=game(5),a=g.arena,h=a.ownHero,id=add(g,7)
  a.hurt(h,8)
  add(g,6,true);add(g,2)
  play(g)
  assert.equal(a.shown[h],23)
  g.states.silence(id)
  add(g,13)
  assert.equal(a.shown[h],23)
})
test('Whisper excludes allies and expires after one opposing turn',()=>{
  const g=game(3),a=g.arena,friend=add(g,4),id=add(g,6,true)
  assert.ok(!g.cast(1,friend))
  play(g,id)
  assert.equal(g.hand.cards.length,4)
  assert.ok(g.turn()&&settle(g)&&!g.canAttack(id))
  assert.ok(g.turn()&&settle(g)&&g.turn()&&settle(g)&&g.canAttack(id))
})
test('Beyond shuffles three nightmares only into opponent deck, no automatic damage',()=>{
  const g=game(8),a=g.arena,to=add(g,4,true),foe=g.duel.rival,count=foe.remaining
  g.random=()=>.999
  play(g,to)
  assert.equal(foe.remaining,count+3)
  assert.equal(foe.deckSnapshot().filter(x=>x.art===inserts.nightmare.art).length,3)
  assert.ok(g.turn()&&settle(g))
  assert.equal(a.shown[a.ownHero],30)
  play(g,-1,g.hand.cards.at(-1).id)
  assert.equal(a.shown[a.ownHero],28)
})
test('Life draw, pain growth and reflection use actual loss, active owner and silence',()=>{
  const g=game(9),a=g.arena,h=a.ownHero,other=a.enemyHero,id=add(g,11),reflect=add(g,16)
  assert.equal(heroFace(g.player,0),'vb2-cult-21')
  g.states.grant(h,{armor:1})
  assert.ok(g.usePower()&&!g.usePower())
  assert.deepEqual([a.shown[h],a.shown[other],a.power(id),a.shown[id],g.hand.cards.length],[29,29,3,4,5])
  play(g)
  assert.deepEqual([a.shown[h],a.shown[other],a.power(id)],[27,27,4])
  g.states.silence(reflect)
  extra(g,card(15))
  assert.deepEqual([a.shown[h],a.shown[other],a.power(id)],[22,27,5])
  assert.ok(g.turn()&&settle(g))
  dealLoss(g,h,2,'test')
  assert.equal(a.power(id),5)
})
test('Sacrifice consumes an ally, draws two and heals for its death',()=>{
  const g=game(10),a=g.arena,id=add(g,4),other=add(g,6,true)
  add(g,14)
  a.hurt(a.ownHero,5)
  assert.ok(!g.cast(1,other))
  play(g,id)
  assert.deepEqual([a.shown[a.ownHero],g.graveyard.length,g.hand.cards.length],[27,1,5])
})
test('Blood bargain can buff either side but lethal cost ends the effect',()=>{
  for(const enemy of [false,true]){
    const g=game(12),a=g.arena,id=add(g,4,enemy)
    play(g,id)
    assert.deepEqual([a.shown[a.ownHero],a.power(id),a.shown[id]],[27,4,7])
    a.hurt(a.ownHero,24)
    assert.ok(g.cast(g.hand.cards[0].id,id))
    assert.ok(a.closed)
    assert.equal(a.power(id),4)
  }
})
test('Gaze heals on lethal only, divine shield prevents the kill',()=>{
  for(const divine of [false,true]){
    const g=game(17),a=g.arena,to=add(g,9,true)
    a.hurt(a.ownHero,5)
    g.states.grant(to,{divine})
    play(g,to)
    assert.deepEqual([a.shown[to],a.shown[a.ownHero]],[divine?2:0,divine?25:27])
  }
})
test('Prophecy moves originals, preserves unchosen order and closes the offer',()=>{
  const g=game(18,[4,6,9,14,16].map(card))
  assert.ok(g.cast(1))
  const q=g.decisions.pending
  assert.deepEqual(q.cards.map(c=>c.name),[16,14,9].map(i=>card(i).name))
  assert.ok(g.decisions.answer(q,1)&&!g.decisions.answer(q,1))
  assert.equal(g.hand.cards.at(-1).card,card(14))
  assert.deepEqual(g.player.deckSnapshot(),[6,4,16,9].map(card))
})
test('Wave hits all units and own hero, Rift destroys before applying hero damage',()=>{
  for(const n of [19,20]){
    const g=game(n),a=g.arena,id=add(g,16),foe=add(g,6,true)
    play(g)
    assert.deepEqual([a.shown[id],a.shown[foe],a.shown[a.ownHero],a.shown[a.enemyHero]],n===19?[3,0,27,27]:[0,0,25,30])
  }
})
test('Quest and secrets share five slots in either order, reset clears progress',()=>{
  const g=game(1),h=g.arena.ownHero
  const secrets=pool.filter(c=>c.recipe?.effects[0]?.steps[0]?.action==='secret')
  assert.ok(secrets.length>=5)
  for(const card of secrets.slice(0,5))g.secrets.arm({owner:h,card})
  assert.ok(!g.cast(1))
  g.secrets.clear()
  play(g)
  for(const card of secrets.slice(0,5))g.secrets.arm({owner:h,card})
  assert.equal(g.secrets.count(h),4)
  g.reset()
  assert.equal(g.quests.get(h),undefined)
})
test('Quest on opposing side counts death summons for its owner after seats reverse',()=>{
  const g=game(1),a=g.arena,h=a.ownHero
  play(g)
  add(g,2)
  assert.ok(g.turn()&&settle(g))
  g.hand.setMana(10)
  extra(g,card(20))
  assert.equal(g.quests.get(h).progress,1)
  assert.equal(a.card(a.row(1)[0]).tribe,'tentacle')
  assert.equal(g.quests.get(a.ownHero),undefined)
})
test('Damage blocked by divine shield triggers neither hero reaction',()=>{
  const g=game(9),a=g.arena,id=add(g,11)
  add(g,16)
  g.states.grant(a.ownHero,{divine:true})
  play(g)
  assert.deepEqual([a.power(id),a.shown[a.enemyHero],a.shown[a.ownHero]],[2,30,30])
})
test('Ritual recipes reject unknown rewards, bad tribe, quantities and context',()=>{
  for(const [n,bad] of [[1,{reward:'unknown'}],[1,{tribe:'bad'}],[5,{count:8}],[8,{insert:'bad'}],[17,{value:-1}],[18,{amount:0}]]){
    const recipe=structuredClone(card(n).recipe)
    Object.assign(recipe.effects[0].steps[0],bad)
    assert.equal(validRecipe(recipe),false)
  }
  const recipe=structuredClone(card(16).recipe)
  recipe.effects[0].when='turnEnd'
  assert.equal(validRecipe(recipe),false)
})
test('Whisper consumes one windfury swing and can be cleansed',()=>{
  for(const cleanse of [true,false]){
    const g=game(3),a=g.arena,id=add(g,6,true)
    g.states.grant(id,{windfury:true})
    play(g,id)
    if(cleanse)g.states.cleanse(id,'debuffs')
    assert.ok(g.turn()&&settle(g))
    assert.ok(g.attack(id,a.enemyHero)&&settle(g))
    assert.equal(g.canAttack(id),cleanse)
  }
})
test('Enemy attacks never reflect, own weapon retaliation does',()=>{
  const g=game(16),a=g.arena,h=a.ownHero,enemy=a.enemyHero
  add(g,16)
  const to=add(g,9,true)
  g.gear.equip(0,{cardId:'test',attack:1,durability:1})
  assert.ok(g.attack(h,to)&&settle(g))
  assert.deepEqual([a.shown[h],a.shown[enemy]],[27,27])
  assert.ok(g.turn()&&settle(g)&&g.attack(to,h)&&settle(g))
  assert.deepEqual([a.shown[h],a.shown[enemy]],[24,27])
})
