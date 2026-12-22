import {bladeTime,flight,echoPose} from '../src/animation/blades.ts'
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
const card=n=>pool.find(x=>x.cardId==='VB-B2000'+(140+n))
function game(n=1,tail=[]){
  const g=new Match([],100,pool)
  g.startDuel([...tail,...Array(4).fill(card(n))],Array(20).fill(card(1)),()=>.999)
  g.random=()=>0
  g.hand.setMana(10)
  layout(g)
  return g
}
function add(g,n,enemy=false){
  const id=placeCreated(g,card(n),!enemy)
  g.justSummoned.delete(id)
  g.arena.spent.delete(id)
  layout(g)
  return id
}
function play(g,to=-1){
  const b=layout(g)
  const move=actions(g).find(x=>x.id===g.hand.cards[0].id&&x.to===to)
  assert.ok(move&&execute(g,move,b)&&settle(g,move))
}
function trap(g,n){g.secrets.arm({owner:g.arena.enemyHero,card:card(n)})}
test('Mirage has two legal decks covering all twenty cards',()=>{
  const decks=playDecks(pool).filter(d=>d.faction==='mirage')
  assert.deepEqual(decks.map(d=>d.id),['blades','court'])
  assert.equal(new Set(decks.flatMap(d=>d.cards.filter(c=>c.faction==='mirage'))).size,20)
  for(const d of decks)assert.ok(checkDeck({...d,ids:d.cards.map(c=>c.cardId)},pool).ready)
})
test('Combo counts earlier plays by owner, never powers, tokens or previous turns',()=>{
  for(const n of [3,5,8])for(const count of [0,2]){
    const g=game(n,[card(1),card(1)]),a=g.arena
    g.plays.record(g,card(1))
    g.plays.nextTurn()
    add(g,1)
    assert.ok(g.usePower())
    for(let i=0;i<count;i++)g.plays.record(g,card(1))
    play(g)
    const id=a.row(0).at(-1),bonus=n===8?2*count:n===3&&count?1:0
    assert.deepEqual([a.power(id),a.shown[id]],[card(n).attack+bonus,card(n).health+bonus])
    assert.equal(g.hand.cards.length,n===5&&count?5:3)
    if(n===3)assert.ok(g.states.get(id).cloak)
    g.states.silence(id)
    assert.equal(a.power(id),card(n).attack)
  }
})
test('Phase cut targets either hero, doubles from previous play and triggers spell draw',()=>{
  const g=game(6,[card(1),card(1)]),a=g.arena
  add(g,7)
  play(g,a.ownHero)
  play(g,a.enemyHero)
  assert.deepEqual([a.shown[a.ownHero],a.shown[a.enemyHero],g.hand.cards.length],[28,26,4])
})
test('Pickpocket draws on real enemy hero damage only',()=>{
  const g=game(1,[card(2)]),id=add(g,1)
  assert.ok(g.attack(id,g.arena.enemyHero)&&settle(g))
  assert.equal(g.hand.cards.length,5)
})
test('Full health filter, ally discount, enemy return and destruction',()=>{
  for(const n of [2,4,19,20]){
    const g=game(n),a=g.arena,ally=add(g,7),foe=add(g,7,true)
    if(n===2)a.hurt(ally,1)
    assert.ok(!g.cast(1,n===4?foe:ally))
    play(g,n===4?ally:foe)
    if(n===2)assert.equal(a.shown[foe],2)
    if(n===4)assert.equal(g.hand.cost(g.hand.cards.at(-1).card),3)
    if(n===19)assert.equal(g.opposingHand.cost(g.opposingHand.cards.at(-1).card),5)
    assert.equal(g.graveyard.length,n===20?1:0)
  }
})
test('Sandstorm hits only enemy minions and draws once',()=>{
  const g=game(18,[card(3)]),ally=add(g,1),foe=add(g,1,true)
  play(g)
  assert.deepEqual([g.arena.shown[ally],g.arena.shown[foe],g.hand.cards.at(-1).card.name],[2,1,card(3).name])
})
test('Dagger keeps durability and spends attack on disappearance, poison stays local',()=>{
  const g=game(17),a=g.arena,h=a.ownHero,to=add(g,7,true)
  assert.equal(heroFace(g.player,0),'vb2-mirage-21')
  assert.ok(!g.cast(1)&&g.usePower())
  const copy=observe(g)
  play(g)
  assert.equal(copy.arena.power(h),1)
  trap(g,12)
  assert.ok(g.attack(h,to)&&settle(g))
  assert.deepEqual([a.power(h),g.gear.slot(0).remaining,g.canAttack(h),g.graveyard.length],[3,2,false,0])
  assert.equal(g.opposingHand.cost(g.opposingHand.cards.at(-1).card),3)
  assert.ok(g.turn()&&g.turn()&&settle(g))
  assert.ok(g.attack(h,a.enemyHero)&&settle(g))
  assert.equal(g.gear.slot(0).remaining,1)
})
test('Friendly fire leaves secret armed without alternate, then hits another ally',()=>{
  const g=game(),a=g.arena,from=add(g,1),to=add(g,7,true)
  trap(g,10)
  assert.ok(g.attack(from,to)&&settle(g))
  assert.equal(g.secrets.count(a.enemyHero),1)
  const next=add(g,1),other=add(g,7)
  assert.ok(g.attack(next,to)&&settle(g))
  assert.deepEqual([a.shown[to],a.shown[other],a.shown[next],g.secrets.count(a.enemyHero)],[3,3,0,0])
})
test('Deck secret is a play, remains private and skips active duplicates',()=>{
  const g=game(14,[card(11),card(13)]),a=g.arena,id=add(g,9)
  play(g)
  assert.deepEqual([g.player.remaining,a.power(id),a.shown[id],g.secrets.count(a.ownHero)],[1,2,4,1])
  assert.equal(observe(g).secrets.count(a.ownHero),1)
  assert.ok(g.turn())
  assert.equal(observe(g).secrets.count(a.enemyHero),0)
  g.hand.setMana(10)
  play(g)
  assert.equal(g.opposingHand.cards.at(-1).card.name,card(1).name)
  assert.equal(g.secrets.count(a.enemyHero),0)
})
test('Ambush works on empty defending row, never on spell, cobra has both traits',()=>{
  const g=game(),a=g.arena
  trap(g,13)
  g.plays.record(g,card(2))
  assert.equal(a.row(1).length,0)
  play(g)
  const [id]=a.row(1)
  assert.deepEqual([a.power(id),a.shown[id],a.card(id).cost,g.states.get(id).poison,g.states.get(id).cloak],[1,2,1,true,true])
  assert.equal(g.secrets.count(a.enemyHero),0)
})
test('Safira rearms once per turn without replay, hunter resolves damage and death, silence stops both',()=>{
  for(const silent of [true,false]){
    const g=game(),a=g.arena,s=add(g,16,true),h=add(g,15,true)
    if(silent){g.states.silence(s);g.states.silence(h)}
    trap(g,11)
    play(g)
    assert.equal(g.secrets.count(a.enemyHero),silent?0:1)
    assert.equal(g.graveyard.length,silent?0:1)
    play(g)
    assert.equal(g.secrets.count(a.enemyHero),0)
    assert.equal(g.graveyard.length,silent?0:2)
    assert.equal(g.played.length,2)
  }
})
test('No legal deck secret or board slot leaves the deck and ambush intact',()=>{
  const g=game(14,[card(11)]),a=g.arena
  g.secrets.arm({owner:a.ownHero,card:card(11)})
  trap(g,13)
  for(let i=0;i<7;i++)add(g,1,true)
  play(g)
  assert.equal(g.player.remaining,1)
  assert.deepEqual([g.secrets.count(a.ownHero),g.secrets.count(a.enemyHero),a.row(1).length],[1,1,7])
})
test('Rearmed secrets survive the seat swap and Safira resets each turn',()=>{
  const g=game(),a=g.arena,owner=a.enemyHero
  add(g,16,true)
  trap(g,11)
  play(g)
  assert.ok(g.turn()&&settle(g))
  assert.equal(observe(g).secrets.count(owner),1)
  assert.ok(g.turn()&&settle(g))
  g.hand.setMana(10)
  play(g)
  assert.equal(g.secrets.count(owner),1)
})
test('Secret retaliation waits for the landing and resolves on both clocks',()=>{
  for(const dt of [16,1000]){
    const g=game(3),a=g.arena
    add(g,15,true)
    trap(g,11)
    const b=layout(g),move=actions(g).find(m=>m.kind==='summon')
    assert.ok(execute(g,move,b))
    for(let i=0;i<400&&(g.play.active||g.locked||g.casting);i++){
      layout(g)
      g.field.advance(dt)
      g.play.advance(dt)
      g.advance(dt)
    }
    assert.deepEqual([g.locked,g.casting,a.row(0).length,g.graveyard.length],[false,false,0,1])
  }
})
test('Unsupported trap templates, trigger contexts and parameters are rejected',()=>{
  for(const [n,bad] of [[13,{template:'unknown'}],[10,{threshold:1}],[12,{delta:-101}],[3,{mode:'unknown'}],[17,{amount:0}]]){
    const r=structuredClone(card(n).recipe)
    Object.assign(r.effects[0].steps[0],bad)
    assert.equal(validRecipe(r),false)
  }
  const r=structuredClone(card(16).recipe)
  r.effects[0].when='turnEnd'
  assert.equal(validRecipe(r),false)
})

test('Blade cues follow confirmed casts, active listeners and actual combo counts',()=>{
  const g=game(6,[card(1),card(1)]),events=[]
  g.onAbility=e=>events.push(e)
  const keeper=add(g,7)
  assert.equal(g.cast(g.hand.cards[0].id,-1),false)
  play(g,g.arena.ownHero)
  g.states.silence(keeper)
  play(g,g.arena.enemyHero)
  assert.deepEqual(events.map(e=>[e.event,e.id,e.count]),[
    ['cast',g.arena.ownHero,0],['draw',keeper,1],['cast',g.arena.enemyHero,1]])
  for(const n of [3,8])for(const count of [0,4]){
    const h=game(n),seen=[]
    h.onAbility=e=>seen.push(e.count)
    for(let i=0;i<count;i++)h.plays.record(h,card(1))
    play(h)
    assert.deepEqual(seen,count?[4]:[])
  }
})
test('Shadow step points to the returned instance even with identical cards',()=>{
  const g=game(4),id=add(g,1),seen=[]
  g.onAbility=e=>seen.push(e)
  g.hand.add(card(1))
  play(g,id)
  assert.equal(seen[0].returned,g.hand.cards.at(-1))
  assert.equal(seen[0].id,id)
})

test('Sand travels to the actual slot and all echoes disappear on the battle clock',()=>{
  const from={x:73,y:210},to={x:304,y:711}
  assert.deepEqual(flight(0,from,to,36),from)
  assert.deepEqual(flight(1,from,to,36),to)
  for(let i=0;i<6;i++){
    assert.ok(echoPose(.25,i,6).alpha>0)
    assert.equal(echoPose(1,i,6).alpha,0)
  }
  assert.equal(bladeTime('phase',-1),0)
  assert.equal(bladeTime('shadow',800),1)
})

test('Shadow step uses amber only on the returned instance, even after the trail ends',async()=>{
  const {blades}=await import('../src/arena/blades.ts')
  const g=game(4),id=add(g,1),fx=blades(g,{})
  g.hand.add(card(1))
  play(g,id)
  const item=g.hand.cards.at(-1)
  assert.equal(fx.amber(item),true)
  assert.equal(fx.amber(g.hand.cards.at(-2)),false)
  assert.equal(fx.amber({...item}),false)
})

test('Relics open and close on one clock, and circling blades stay opposite',async()=>{
  const {orbit,unroll,grain}=await import('../src/animation/blades.ts')
  assert.equal(unroll(0),0)
  assert.equal(unroll(.5),1)
  assert.equal(unroll(1),0)
  for(const t of [.02,.27,.52,.94]){
    const a=orbit(t,0),b=orbit(t,1)
    assert.ok(Math.abs(a.x+b.x)+Math.abs(a.y+b.y)<1e-8)
    assert.ok(a.scale!==b.scale)
    assert.deepEqual(grain(11,t),grain(11,t))
  }
  assert.equal(grain(23,1).light,0)
})

test('Shadows spiral in without flipping orientation mid-flight',()=>{
  const first=echoPose(.12,0,4)
  const next=echoPose(.26,0,4)
  assert.notEqual(first.x,next.x)
  assert.equal(first.mirror,next.mirror)
  assert.equal(first.lean,next.lean)
  assert.ok(first.alpha>echoPose(.12,3,4).alpha)
})

test('Mirage separates the far and near blade, and brackets the unit with four scrolls',async()=>{
  const {orbit,scrollPose}=await import('../src/animation/blades.ts')
  for(let i=0;i<=100;i++){
    const pair=[0,1].map(n=>orbit(i/100,n))
    assert.notEqual(pair[0].behind,pair[1].behind)
    for(const p of pair)assert.ok(Math.hypot(p.x,p.y)>1)
  }
  const pages=[0,1,2,3].map(i=>scrollPose(.5,i))
  assert.equal(new Set(pages.map(p=>[Math.sign(p.x),Math.sign(p.y)].join())).size,4)
  assert.ok(pages.every(p=>Math.hypot(p.x,p.y)>1))
})
test('Kassim keeps one runner per earlier play and a clear central portrait',()=>{
  for(const count of [1,2,3,4,6]){
    const poses=Array.from({length:count},(_,i)=>echoPose(.31,i,count))
    assert.equal(new Set(poses.map(p=>p.x+','+p.y)).size,count)
    for(const p of poses)assert.ok(Math.hypot(p.x,p.y)>1.12&&p.mirror===(p.x>0))
  }
})

test('Only the exact blade hit replaces the default lightning',async()=>{
  const {blades}=await import('../src/arena/blades.ts')
  for(const n of [2,6]){
    const g=game(n),id=add(g,7,true),fx=blades(g,{})
    assert.ok(g.cast(g.hand.cards[0].id,id))
    const hit=g.arena.tracks.find(x=>x.to===id)
    assert.ok(hit)
    assert.ok(fx.replaced.has(hit))
    assert.ok(!fx.replaced.has({...hit}))
  }
})
