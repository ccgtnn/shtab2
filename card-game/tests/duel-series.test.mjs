import {isReinforcement} from '../src/domain/reinforcements.ts'
import {second} from '../src/release/second.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {read} from '../src/arena/layout.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {playDecks,releaseDecks,shuffleSource} from '../src/release/duelDecks.ts'

const library=discoveryCatalog({})
const presets=releaseDecks(library)
// No injected cards or resources. The two clocks exercise the same command stream.
function run(left,right,seed,phone,dt){
  const g=new Match(catalog(),100,library),a=g.arena
  const settings=read(null,phone?'phone':'desktop')
  const layout=()=>g.layout(phone?390:1366,phone?844:768,settings)
  g.random=shuffleSource(String(seed+500))
  g.startDuel(left.cards,right.cards,shuffleSource(String(seed)))
  function settle(){
    for(let step=0;step<600;step++){
      const b=layout()
      g.motion.place(g.hand.cards,b.hand,b.cards)
      g.field.advance(dt)
      g.play.advance(dt)
      const q=g.decisions.pending
      if(q)assert.ok(g.decisions.answer(q,0))
      if(g.choosing)assert.ok(targets().some(id=>g.chooseCry(id)))
      g.advance(dt)
      if(!g.resolving&&!g.reflow&&!g.play.active&&!g.field.moving)break
      assert.ok(step<599,'stuck '+g.duel.turn+' '+g.played.at(-1)?.card.name)
    }
    const board=[...a.row(0),...a.row(1)]
    assert.equal(new Set(board).size,board.length)
    for(const side of [0,1])assert.ok(a.row(side).length<=7)
    for(const p of g.duel.players)assert.ok(p.hand.mana>=0&&p.hand.cards.length<=10)
  }
  function targets(){
    return [...a.row(1),a.enemyHero,...a.row(0),a.ownHero,-1]
  }
  function play({card,id}){
    if(g.reason(id))return false
    if(card.kind==='spell')return targets().some(to=>g.cast(id,to))
    if(card.kind==='weapon')return g.equip(id)
    const b=layout(),p=g.field.expanded()[0]
    g.motion.place(g.hand.cards,b.hand,b.cards)
    return !!p&&g.aim(id,p,phone,b)&&g.drop(p,b)
  }
  while(!a.closed){
    assert.ok(g.duel.turn<=120)
    settle()
    for(let i=0;!a.closed;i++){
      assert.ok(i<40)
      const played=g.hand.cards.slice().sort((x,y)=>y.card.cost-x.card.cost).find(play)
      if(!played){
        const foes=seed%2?[a.enemyHero,...a.row(1)]:[...a.row(1),a.enemyHero]
        if(![...a.row(0),a.ownHero].some(from=>foes.some(to=>g.attack(from,to))))break
      }
      settle()
    }
    if(!a.closed)assert.ok(g.turn())
  }
  assert.ok(!a.shown[a.ownHero]||!a.shown[a.enemyHero])
  return {
    turn:g.duel.turn,hp:a.shown,
    plays:g.played.map(x=>[x.owner,x.card.cardId]),
    graves:g.graveyard.map(x=>[x.owner,x.card.cardId]),
    hands:g.duel.players.map(p=>p.hand.cards.map(x=>x.card.cardId)),
    armor:[a.ownHero,a.enemyHero].map(id=>g.states.get(id).armor)
  }
}

test('first release · complete duels with equal outcomes on both clocks and layouts',()=>{
  const used=new Set()
  const rounds=Number(process.env.VB_DUEL_ROUNDS??1)
  for(let round=0;round<rounds;round++){
    for(const [i,left] of presets.entries())for(const [j,right] of presets.entries()){
      const seed=1+(round*presets.length+i)*presets.length+j
      try{
        const phone=run(left,right,seed,true,1000)
        const desktop=run(left,right,seed,false,83)
        assert.deepEqual(phone,desktop)
        for(const [,id] of phone.plays)used.add(id)
      }catch(error){
        throw new Error(left.id+' vs '+right.id+' · '+seed,{cause:error})
      }
    }
  }
  assert.deepEqual(library.filter(c=>!isReinforcement(c.cardId)&&!second.active.has(c.art)&&!used.has(c.cardId)).map(c=>c.name),[])
})

test('Second release presets finish on both clocks against each other and the first release',()=>{
  const all=playDecks(library)
  for(const left of all.filter(d=>d.faction==='sun'||d.faction==='growth'||d.faction==='mirage'||d.faction==='cult'||d.faction==='flawless'))for(const [i,right] of all.entries()){
    const seed=100+i
    assert.deepEqual(run(left,right,seed,true,1000),run(left,right,seed,false,83),left.id+' vs '+right.id)
  }
})
