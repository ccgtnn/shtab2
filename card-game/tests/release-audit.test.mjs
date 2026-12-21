import {placeCreated} from '../src/arena/creation.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {originals} from '../src/release/library.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import cards from '../content/release1/cards.json' with {type:'json'}
import recipes from '../content/release1/recipes.json' with {type:'json'}

const saved=readEdits(JSON.stringify({version:2,cards:originals}))
const card=n=>editedCard('VB-B2000'+String(n).padStart(3,'0'),saved)
const release=cards.map(c=>card(Number(c.id.slice(-3))))
test('release · every printed definition survives catalogue v2 and enters both draw piles',()=>{
  assert.equal(new Set(release.map(c=>c.cardId)).size,94)
  for(const [i,c] of release.entries()){
    const expected=cards[i]
    const stats=c.kind==='spell'?null:c.attack+'/'+(c.health??c.durability)
    const kind={'Существо':'creature','Оружие':'weapon','Заклинание':'spell','Секрет':'spell'}[expected.type]
    assert.deepEqual([c.releaseId,c.name,c.cost,stats,c.kind],
      [expected.id,expected.name,expected.cost,expected.stats,kind],expected.id)
    assert.deepEqual(c.recipe,recipes[expected.id],expected.id)
  }
  const g=new Match(release)
  g.startDuel(release,release)
  for(const own of [true,false]){
    const hand=own?g.hand:g.opposingHand
    const pile=[...g.deckFor(own),...hand.cards.map(x=>x.card).filter(c=>!c.token)]
    assert.deepEqual(pile.map(c=>c.cardId).sort(),release.map(c=>c.cardId).sort())
  }
})
function duel(first,second,phone=false){
  const g=new Match(release)
  g.random=()=>.9999
  g.startDuel(first.map(card),second.map(card))
  function settle(){
    g.layout(phone?390:1366,phone?844:768,read(null,phone?'phone':'desktop'))
    for(let i=0;i<12;i++)g.advance(800)
    g.layout(phone?390:1366,phone?844:768,read(null,phone?'phone':'desktop'))
    g.field.advance(3000)
  }
  function cast(n,to){
    const slot=g.hand.cards.find(x=>x.card.releaseId===card(n).releaseId)
    assert.ok(slot&&g.cast(slot.id,to),'cast '+n)
    settle()
  }
  settle()
  return {g,cast,settle}
}
for(const phone of [true,false])test('release · alternating turns with secrets and lethal damage · '+(phone?'phone':'desktop'),()=>{
  const {g,cast,settle}=duel(Array(30).fill(26),Array(30).fill(41),phone)
  const a=g.arena,h=a.ownHero
  let blocked=false
  for(let i=0;i<30&&!a.closed;i++){
    if(a.ownHero===h){
      if(g.hand.mana>=4&&!g.secrets.count(h))cast(26)
    }else{
      while(!a.closed&&g.hand.mana>=2&&g.hand.cards.some(x=>x.card.releaseId===card(41).releaseId)){
        const before=a.shown[h]
        cast(41,h)
        if(before===a.shown[h])blocked=true
      }
    }
    if(!a.closed){assert.ok(g.turn());settle()}
  }
  assert.ok(blocked)
  assert.equal(a.shown[h],0)
  assert.ok(a.closed)
})
test('release · 057 + 039 · return to current controller, even during temporary control',()=>{
  const {g,cast,settle}=duel(Array(12).fill(67),[...Array(8).fill(39),57,39,57,39])
  const a=g.arena,id=a.insert(card(67),0)
  assert.ok(g.turn())
  settle()
  g.hand.setMana(10)
  cast(57,id)
  assert.ok(a.friendly(id))
  cast(39,id)
  const received=g.hand.cards.filter(x=>x.card.releaseId===card(67).releaseId)
  assert.equal(received.length,1)
  assert.equal(g.hand.cost(received[0].card),3)
  assert.equal(g.opposingHand.cards.length,4)
  assert.ok(g.turn())
  assert.equal(a.row(0).length+a.row(1).length,0)
})

for(const c of release)test('duel · play and pass · '+c.releaseId,()=>{
  const n=Number(c.releaseId.slice(-3))
  const {g,settle,cast}=duel([...Array(11).fill(67),41],[41,42,67,41,28,22,67,41,41,42,67,n])
  const a=g.arena
  g.hand.setMana(2)
  cast(41,a.enemyHero)
  const foe=a.insert(card(67),0)
  a.insert(card(80),1)
  assert.ok(g.turn())
  a.insert(card(67),0)
  a.hurt(foe,1)
  g.states.grant(foe,{burn:1})
  g.hand.setMana(10)
  settle()
  const layout=()=>g.layout(1366,768,read(null,'desktop'))
  const b=layout(),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  const targets=[foe,...a.row(0),a.enemyHero,a.ownHero,...a.row(1),-1]
  const {id,card:held}=g.hand.cards[0]
  assert.equal(held.releaseId,c.releaseId)
  if(c.kind==='spell')assert.ok(targets.some(to=>g.cast(id,to)))
  else if(c.kind==='weapon')assert.ok(g.equip(id))
  else{
    assert.ok(g.aim(id,p,false,b)&&g.drop(p,b))
    layout()
    g.play.advance(5000)
    g.advance(1)
    if(g.choosing)assert.ok(targets.some(to=>g.chooseCry(to)))
  }
  settle()
  const q=g.decisions.pending
  if(q){assert.ok(g.decisions.answer(q,0));settle()}
  assert.ok(!g.hand.cards.some(x=>x.id===id))
  assert.ok(g.played.some(x=>x.card.releaseId===c.releaseId))
  assert.ok(g.turn())
})

test('045 + 047 + 052 · actual healing, live attack, draw and expiry',()=>{
  const {g,cast,settle}=duel([...Array(10).fill(67),45,47],Array(12).fill(67))
  const a=g.arena,id=a.insert(card(67),0)
  a.insert(card(52),1)
  a.hurt(id,2)
  g.hand.setMana(10)
  settle()
  cast(47,id)
  const remaining=g.player.remaining
  cast(45,id)
  assert.deepEqual([a.shown[id],a.maxHealth(id),a.power(id)],[5,5,5])
  assert.equal(g.player.remaining,remaining-1)
  assert.ok(g.turn())
  assert.equal(a.power(id),1)
})
test('023 + 024 + 027 · first freeze pays once, repeated freeze kills the group',()=>{
  const {g,cast,settle}=duel(Array(12).fill(67),[...Array(10).fill(67),27,24])
  const a=g.arena
  for(let i=0;i<3;i++)a.insert(card(67),i)
  assert.ok(g.turn())
  a.insert(card(23),0)
  g.hand.setMana(10)
  settle()
  cast(24)
  assert.ok(a.row(1).every(id=>g.states.get(id).freeze))
  assert.equal(g.states.get(a.ownHero).armor,2)
  cast(27)
  assert.equal(a.row(1).length,0)
  assert.equal(g.states.get(a.ownHero).armor,2)
})

test('017 + 057 + 075 + 063 · mark and rattle pay once each after control changes',()=>{
  const {g,cast,settle}=duel(Array(14).fill(67),[...Array(10).fill(67),17,57,63])
  const a=g.arena,id=placeCreated(g,card(75),true)
  assert.ok(g.turn())
  settle()
  const hero=a.ownHero,p=g.duel.active,other=g.duel.rival
  const before=p.remaining,waiting=other.remaining
  g.hand.setMana(10)
  cast(17,id)
  cast(57,id)
  cast(63,id)
  assert.equal(p.remaining,before-2)
  assert.equal(other.remaining,waiting)
  assert.deepEqual(g.graveyard.map(x=>[x.owner,x.card.releaseId]),[[hero,'VB2-075']])
  assert.ok(g.turn())
  assert.equal(a.row(0).length+a.row(1).length,0)
})
test('035 + 057 + 041 · death returns the phoenix to the temporary controller only',()=>{
  const {g,cast,settle}=duel(Array(12).fill(67),[...Array(10).fill(67),57,41])
  const a=g.arena,id=placeCreated(g,card(35),true)
  g.states.grant(id,{attackBonus:-2})
  assert.ok(g.turn())
  g.states.grant(a.enemyHero,{burn:2})
  settle()
  g.hand.setMana(10)
  cast(57,id)
  cast(41,id)
  const p=g.duel.active
  assert.ok(g.turn())
  assert.equal(p.hand.cards.filter(x=>x.card.releaseId==='VB2-035').length,1)
  assert.equal(a.row(0).length+a.row(1).length,0)
})
test('026 + 055 · hidden play cannot be copied, revealed play can, protection expires',()=>{
  const {g,cast,settle}=duel(Array(12).fill(26),[...Array(9).fill(67),55,41,41])
  const a=g.arena,h=a.ownHero
  a.hurtHero(h,20)
  g.hand.setMana(4)
  cast(26)
  assert.ok(g.turn())
  settle()
  g.hand.setMana(10)
  const slot=g.hand.cards.find(x=>x.card.releaseId==='VB2-055')
  assert.equal(g.cast(slot.id),false)
  assert.equal(g.hand.mana,10)
  cast(41,h)
  cast(41,h)
  assert.equal(a.shown[h],7)
  cast(55)
  const copy=g.hand.cards.at(-1).card
  assert.equal(copy.releaseId,'VB2-026')
  assert.equal(g.hand.cost(copy),3)
  assert.ok(g.turn())
  assert.ok(!g.states.get(h).damageGuard)
})
test('052 + 064 · heal survivors only, preserve deaths on both sides',()=>{
  const {g,cast,settle}=duel(Array(12).fill(67),Array(12).fill(64))
  const a=g.arena,enemy=a.insert(card(67),0)
  assert.ok(g.turn())
  const ally=a.insert(card(67),0),healer=a.insert(card(52),1),guard=a.insert(card(80),2)
  settle()
  g.hand.setMana(5)
  cast(64)
  assert.deepEqual([a.shown[enemy],a.shown[ally]],[0,0])
  assert.equal(a.shown[guard],card(80).health+3)
  assert.equal(a.shown[healer],card(52).health+3)
  assert.equal(g.graveyard.length,2)
})

test('094 · one slot after Aster, allied copy has priority, no second battlecry',()=>{
  const {g,settle}=duel(Array(14).fill(94),Array(14).fill(67),true)
  const a=g.arena
  g.graveyard.push({owner:a.enemyHero,card:card(8)},{owner:a.ownHero,card:card(4)})
  for(let i=0;i<5;i++)placeCreated(g,card(67),true)
  settle()
  g.hand.setMana(9)
  const b=g.layout(390,844,read(null,'phone')),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(g.hand.cards[0].id,p,true,b)&&g.drop(p,b))
  g.layout(390,844,read(null,'phone'))
  g.play.advance(5000)
  settle()
  const row=a.row(0)
  assert.equal(row.length,7)
  const copy=row.find(id=>a.card(id).releaseId==='VB2-004')
  assert.deepEqual([a.power(copy),a.shown[copy]],[4,4])
  assert.equal(g.graveyard.length,2)
  assert.ok(g.turn())
  assert.deepEqual(a.row(1),row)
})
test('026 + burn · damage guard lasts through the owner turn and expires on pass',()=>{
  const {g,cast,settle}=duel(Array(12).fill(26),Array(12).fill(41))
  const a=g.arena,h=a.ownHero
  g.hand.setMana(4)
  cast(26)
  a.hurtHero(h,20)
  g.states.grant(h,{burn:2})
  assert.ok(g.turn()&&g.turn())
  settle()
  assert.equal(a.shown[h],8)
  assert.equal(g.secrets.count(h),0)
  assert.equal(g.states.get(h).burn,1)
  assert.ok(g.states.get(h).damageGuard)
  assert.ok(g.turn())
  settle()
  cast(41,h)
  assert.equal(a.shown[h],5)
})
