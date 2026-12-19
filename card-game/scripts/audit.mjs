import {heroPower,powerCost} from '../src/arena/heroPower.ts'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'

const pool=Object.keys(originals).map(id=>editedCard(id,originals))
const factions=['legions','college','arcanum']
function duel(seed,phone){
  const g=new Match(pool,100,pool),a=g.arena
  let state=seed
  const random=g.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2**32)
  // Alternate all six ordered faction pairs. No duplicate starting cards.
  const homes=[],powers=[]
  function deck(side){
    const offset=side*(1+Math.floor((seed-1)/3)%2)
    const faction=factions[(seed+offset)%3]
    homes.push(faction)
    const own=pool.filter(c=>c.faction===faction)
    const neutral=pool.filter(c=>c.faction==='neutral')
    assert.ok(own.length<=30&&own.length+neutral.length>=30)
    while(own.length<30)own.push(...neutral.splice(Math.floor(random()*neutral.length),1))
    return own
  }
  g.startDuel(deck(0),deck(1),random,homes)
  const heroes=[a.ownHero,a.enemyHero]
  const options=read(null,phone?'phone':'desktop')
  function layout(){
    const b=g.layout(phone?390:1366,phone?844:768,options)
    g.motion.place(g.hand.cards,b.hand,b.cards)
    return b
  }
  const targets=()=>[...a.row(1),a.enemyHero,...a.row(0),a.ownHero]
  function settle(){
    for(let i=0;i<80;i++){
      layout()
      if(a.finished)return
      const q=g.decisions.pending
      if(q)assert.ok(g.decisions.answer(q,0))
      if(g.choosing)assert.ok(targets().some(to=>g.chooseCry(to)))
      g.field.advance(500)
      g.play.advance(500)
      g.advance(500)
      if(!a.closed&&!g.play.active&&!g.locked&&!g.strike&&!g.casting)return
    }
    throw Error('Бой завис, ход '+g.duel.turn)
  }
  function play({card,id}){
    if(g.reason(id))return false
    if(card.kind==='spell')return [-1,...targets()].some(to=>g.cast(id,to))
    if(card.kind==='weapon')return g.equip(id)
    const b=layout(),p=g.field.expanded()[0]
    return g.aim(id,p,phone,b)&&g.drop(p,b)
  }
  function usePower(){
    if(g.duel.active.powerUsed||g.hand.mana<powerCost)return false
    const ids=heroPower(g.duel.active.faction).kind==='armor'?[-1]:heroPower(g.duel.active.faction).kind==='heal'?[a.ownHero,...a.row(0)]:[...a.row(1),a.enemyHero]
    const mana=g.hand.mana
    for(const id of ids)if(g.usePower(id)){
      assert.equal(g.hand.mana,mana-powerCost)
      assert.ok(g.duel.active.powerUsed)
      powers.push([g.duel.turn,g.duel.active.faction,id])
      return true
    }
    assert.equal(g.hand.mana,mana)
    return false
  }
  for(let turn=1;turn<=100;turn++){
    settle()
    for(let i=0;i<60&&!a.closed;i++){
      const played=g.hand.cards.slice().sort((x,y)=>y.card.cost-x.card.cost).some(play)
      if(!played&&!usePower()&&![...a.row(0),a.ownHero].some(from=>[...a.row(1),a.enemyHero].some(to=>g.attack(from,to))))break
      settle()
      for(const side of [0,1])assert.ok(a.room(side)>=0&&a.row(side).length<=7)
      const units=[...a.row(0),...a.row(1)]
      assert.equal(new Set(units).size,units.length)
      assert.ok(g.hand.mana>=0&&g.hand.cards.length<=10)
      assert.ok(i<59)
    }
    if(a.closed){
      settle()
      assert.ok(a.finished)
      const seats=heroes
      return {turn,powers,hp:seats.map(id=>a.shown[id]),grave:g.graveyard.map(x=>x.card.cardId),
        plays:g.plays.entries.map(x=>[heroes.indexOf(x.owner),x.card.releaseId??x.card.name])}
    }
    assert.ok(g.turn())
  }
  throw Error('Превышено ограничение ходов')
}
const runs=120
assert.ok(Number.isSafeInteger(runs)&&runs>0)
const counts=new Map(pool.map(c=>[c.releaseId,[0,0]]))
const uses=new Map(factions.map(f=>[f,0]))
let turns=0
for(let seed=1;seed<=runs;seed++){
  try{
    const desktop=duel(seed,false)
    assert.deepEqual(duel(seed,true),desktop)
    turns+=desktop.turn
    for(const [,home] of desktop.powers)uses.set(home,uses.get(home)+1)
    for(const [owner,id] of desktop.plays)if(counts.has(id))counts.get(id)[owner]++
  }catch(e){console.error({seed});throw e}
}
assert.ok([...uses.values()].every(n=>n>0))
console.log('Силы героев на профиль',Object.fromEntries(uses))
console.log('Пар партий',runs,'· ходов на профиль',turns)
for(const c of pool)console.log(c.releaseId,...counts.get(c.releaseId),c.name)
assert.equal(counts.size,94)
assert.ok([...counts.values()].every(pair=>pair.every(n=>n>0)))
