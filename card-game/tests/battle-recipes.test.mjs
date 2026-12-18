import {cardText} from '../src/arena/inspect.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {catalog} from '../src/arena/catalog.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,duplicate} from '../src/domain/edits.ts'
import {spellTarget} from '../src/arena/targets.ts'
import {recipeText} from '../src/domain/effects/runtime.ts'
const id='VB-12345678'
const patch=n=>structuredClone(prototypeFor(cards[n-1]))
const imported=edit=>readEdits(JSON.stringify({version:2,cards:{[id]:edit}}))
const card=n=>catalog(imported(patch(n)),id).at(-1)
function layout(g){
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 return b
}
function play(g){
 const b=layout(g),p=g.field.expanded()[0]
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 layout(g)
 g.play.advance(5000)
 g.advance(1)
}
test('conditional frost · spends once, waits for ice contact, scales only damage',()=>{
 const frost=card(21),g=new Match([frost,frost]),a=g.arena
 layout(g)
 const to=a.row(1)[1]
 g.states.grant(0,{spellPower:1})
 assert.equal(spellTarget(frost.spell,frost.recipe),'creature')
 assert.ok(!g.cast(1,a.enemyHero))
 g.states.grant(to,{barrier:true})
 assert.ok(!g.cast(1,to))
 assert.equal(g.hand.mana,6)
 g.states.grant(to,{barrier:false})
 assert.ok(g.cast(1,to))
 assert.equal(g.hand.mana,5)
 assert.ok(!g.turn()&&!g.cast(2,to))
 assert.ok(!g.states.get(to).freeze)
 g.advance(440)
 assert.ok(g.states.get(to).freeze)
 assert.equal(a.shown[to],6)
 assert.match(g.log[0],/Иней/)
 assert.ok(g.cast(2,to))
 g.advance(2500)
 assert.equal(a.shown[to],1)
 assert.equal(g.hand.mana,4)
})
test('any character · both heroes, own unit and enemy, standard bolt stays hostile',()=>{
 for(const n of [41,42])for(const role of ['ownHero','enemyHero','ally','enemy']){
  const c=card(n),g=new Match([c]),a=g.arena
  layout(g)
  const to=role==='ally'?1:role==='enemy'?a.row(1)[1]:a[role]
  g.states.grant(to,{armor:0})
  const hp=a.shown[to]
  assert.equal(spellTarget(c.spell,c.recipe),'character')
  assert.ok(g.cast(1,to))
  assert.equal(a.shown[to],hp)
  g.advance(5000)
  assert.equal(a.shown[to],hp-(n===41?3:6))
 }
 const g=new Match(catalog())
 layout(g)
 assert.ok(!g.cast(6,0)&&!g.cast(6,g.arena.ownHero))
})
test('entry · resolves once after landing at 0, 2 and 7 enemies, limited by cap and missing HP',()=>{
 for(const [foe,wound,heal] of [[0,20,0],[2,20,6],[7,20,12],[7,1,1]]){
  const g=new Match([card(92)]),a=g.arena
  g.reset(0,1,foe)
  a.hurtHero(a.ownHero,wound)
  play(g)
  g.advance(1500)
  assert.equal(a.shown[a.ownHero],30-wound+heal)
  assert.equal(g.hand.mana,1)
 }
})
test('self damage · shields, armor, silence, lethal and reversed ownership',()=>{
 const v=card(11),bolt=card(41)
 const g=new Match([v,bolt,bolt,bolt,bolt]),a=g.arena
 g.reset(0,5,0)
 play(g)
 const unit=a.row(0)[0],hero=a.ownHero
 g.states.grant(unit,{divine:true,armor:3})
 for(const [i,expected] of [[2,4],[3,4],[4,6],[5,6]]){
  g.hand.setMana(10)
  if(i===5)g.states.silence(unit)
  assert.ok(g.cast(i,unit))
  g.advance(2500)
  assert.equal(g.states.get(hero).armor,expected)
 }
 const m=new Match([]),b=m.arena
 m.startDuel(Array(10).fill(v),Array(10).fill(card(42)))
 m.hand.setMana(3)
 play(m)
 const owner=b.ownHero
 assert.ok(m.turn())
 layout(m)
 m.hand.setMana(6)
 assert.ok(m.cast(1,b.row(1)[0]))
 m.advance(4000)
 assert.equal(m.states.get(owner).armor,2)
 assert.ok(!m.states.get(b.ownHero).armor)
})
test('direct and retaliatory damage trigger both veterans exactly once',()=>{
 const v=card(11),g=new Match([]),a=g.arena
 g.startDuel(Array(12).fill(v),Array(12).fill(v))
 for(let i=0;i<2;i++){
  g.hand.setMana(3)
  play(g)
  assert.ok(g.turn())
 }
 layout(g)
 assert.ok(g.attack(a.row(0)[0],a.row(1)[0]))
 g.advance(3000)
 for(const h of [a.ownHero,a.enemyHero])assert.equal(g.states.get(h).armor,2)
})
test('recipe import · independent edits, generated text, no partial or mixed execution',()=>{
 const e=imported(patch(21)),copy=duplicate(id,e)
 copy.recipe.effects[0].steps[0].then[0].amount=8
 assert.match(recipeText(copy.recipe),/8 урона/)
 assert.match(recipeText(e[id].recipe),/4 урона/)
 assert.throws(()=>imported({...copy,rules:{spell:'spark',damage:3}}))
 assert.throws(()=>imported({...copy,recipe:patch(92).recipe}))
 copy.recipe.effects[0].steps[0].else=[]
 assert.throws(()=>imported(copy))
})
test('armor trigger on a random enemy deathrattle uses the same damage event',()=>{
 const g=new Match([]),a=g.arena,v=card(11),rat=card(65)
 g.startDuel(Array(8).fill(v),Array(8).fill(rat))
 g.random=()=>0
 g.hand.setMana(3)
 play(g)
 assert.ok(g.turn())
 play(g)
 assert.ok(g.turn())
 layout(g)
 assert.ok(g.attack(a.row(0)[0],a.row(1)[0]))
 for(let i=0;i<20;i++)g.advance(500)
 assert.equal(a.shown[a.row(0)[0]],2)
 assert.equal(g.states.get(a.ownHero).armor,4)
})
test('combined creature · entry armor, healing, taunt and later armor stack independently',()=>{
 const edit=patch(11),r=edit.recipe
 r.keywords=['taunt']
 r.effects.unshift({when:'enter',steps:[{action:'armor',target:'ownHero',amount:3},
   {action:'heal',target:'ownHero',amount:4}]})
 const unit=catalog(imported(edit),id).at(-1)
 assert.equal(cardText(unit,true).split('Провокация').length,2)
 const g=new Match([unit,card(41)]),a=g.arena
 g.reset(0,2,0)
 a.hurtHero(a.ownHero,10)
 const previous=g.states.get(a.ownHero).armor??0
 play(g)
 assert.equal(a.shown[a.ownHero],24)
 assert.equal(g.states.get(a.ownHero).armor,previous+3)
 assert.ok(g.states.get(a.row(0)[0]).taunt)
 g.hand.setMana(10)
 assert.ok(g.cast(2,a.row(0)[0]))
 g.advance(2500)
 assert.equal(g.states.get(a.ownHero).armor,previous+5)
 r.effects[1].steps[0]={action:'heal',target:'ownHero',amount:3}
 assert.throws(()=>imported(edit))
})
function autoCard(action,target,amount,base=41){
 const edit=patch(base)
 edit.recipe.effects[0].steps=[{action,target,amount}]
 return catalog(imported(edit),id).at(-1)
}
test('automatic spells · no manual target, random pool, no payment on empty row',()=>{
 const c=autoCard('damage','randomEnemyUnit',2),g=new Match([c]),a=g.arena
 g.reset(1,1,0)
 layout(g)
 assert.equal(spellTarget(c.spell,c.recipe),'free')
 assert.ok(!g.cast(1))
 assert.equal(g.hand.mana,6)
 g.reset(1,1,2)
 layout(g)
 g.states.grant(0,{spellPower:1})
 g.random=()=>.99
 assert.ok(!g.cast(1,a.row(1)[0]))
 assert.ok(g.cast(1))
 g.advance(2500)
 assert.deepEqual(a.row(1).map(i=>a.shown[i]),[4,3])
 const h=new Match([autoCard('damage','randomEnemy',2)])
 h.reset(0,1,0)
 layout(h)
 const hero=h.arena.enemyHero,before=h.arena.shown[hero]
 assert.ok(h.cast(1))
 h.advance(2500)
 assert.equal(h.arena.shown[hero],before-2)
})
test('area damage · both rows, enemy row only, spell power and shields',()=>{
 for(const target of ['enemyUnits','allOthers']){
  const g=new Match([autoCard('damage',target,1)]),a=g.arena
  g.reset(2,1,2)
  layout(g)
  const [first,second]=a.row(1),ally=a.row(0)[0],hp=a.shown[ally]
  g.states.grant(first,{divine:true})
  g.states.grant(ally,{spellPower:1})
  assert.ok(g.cast(1))
  g.advance(219)
  assert.equal(a.shown[second],6)
  g.advance(1)
  assert.equal(a.shown[first],4)
  assert.equal(a.shown[second],4)
  assert.equal(a.shown[ally],hp-(target==='allOthers'?2:0))
 }
})
test('VB2-081 · excludes source, includes both sides, ignores spell power',()=>{
 const g=new Match([card(81)]),a=g.arena
 g.reset(1,1,2)
 const ally=a.row(0)[0],hp=a.shown[ally]
 g.states.grant(ally,{spellPower:3})
 play(g)
 const gun=a.row(0).find(i=>i!==ally)
 g.advance(3000)
 assert.equal(a.shown[gun],4)
 assert.equal(a.shown[ally],hp-1)
 assert.deepEqual(a.row(1).map(i=>a.shown[i]),[3,5])
})
test('VB2-038 and VB2-082 · matching draw, misses keep the deck intact',()=>{
 for(const [n,expected] of [[38,41],[82,92]]){
  const g=new Match([card(n),card(41),card(92),card(11)])
  g.reset(0,1,0)
  play(g)
  assert.equal(g.hand.cards[0].card.name,card(expected).name)
  const p=new Match([])
  p.startDuel(Array(6).fill(card(n)),Array(7).fill(card(11)))
  p.hand.setMana(10)
  play(p)
  assert.equal(p.duel.active.remaining,2)
  assert.equal(p.duel.active.fatigue,0)
  assert.match(p.log[0],/нет подходящей/)
 }
})
test('VB2-075 · rival death draws into owner hand unless silenced',()=>{
 for(const muted of [false,true]){
  const g=new Match([]),a=g.arena
  g.startDuel(Array(7).fill(card(75)),Array(8).fill(card(42)))
  const owner=g.duel.active
  g.hand.setMana(10)
  play(g)
  assert.ok(g.turn())
  layout(g)
  const to=a.row(1)[0]
  if(muted)g.states.silence(to)
  g.hand.setMana(10)
  assert.ok(g.cast(1,to))
  for(let i=0;i<10;i++)g.advance(500)
  assert.equal(owner.remaining,muted?3:2)
  assert.equal(owner.hand.cards.length,muted?3:4)
  assert.equal(g.duel.active.remaining,3)
 }
})
test('draw spell · frees its slot before burn and fatigue resolves through armor',()=>{
 const c=autoCard('draw','deck',3),g=new Match([])
 g.startDuel(Array(6).fill(c),Array(6).fill(c))
 layout(g)
 while(g.hand.cards.length<10)g.hand.add(c)
 g.hand.setMana(10)
 const hero=g.arena.ownHero
 g.states.grant(hero,{armor:1})
 assert.ok(g.cast(1))
 assert.equal(g.hand.cards.length,10)
 assert.equal(g.duel.active.remaining,0)
 assert.equal(g.duel.active.fatigue,1)
 assert.equal(g.arena.shown[hero],30)
 assert.ok(g.log.some(line=>line.includes('сгорела')))
 assert.ok(g.cast(2))
 assert.equal(g.arena.shown[hero],21)
})
test('VB2-005 · only wounded opponents, current HP rechecked before paying',()=>{
 for(const hero of [false,true]){
  const g=new Match([card(5)]),a=g.arena
  const ally=a.row(0)[0],other=a.row(1)[1],to=hero?a.enemyHero:a.row(1)[0]
  for(const id of [ally,to,a.ownHero])a.hurt(id,1)
  play(g)
  assert.ok(g.choosing)
  for(const id of [ally,a.ownHero,other])assert.ok(!g.chooseCry(id))
  a.heal(to,1)
  assert.ok(!g.chooseCry(to))
  assert.equal(g.hand.mana,6)
  a.hurt(to,1)
  const hp=a.shown[to]
  assert.ok(g.chooseCry(to))
  assert.equal(g.hand.mana,3)
  assert.ok(!g.chooseCry(to))
  assert.ok(!g.turn())
  g.advance(219)
  assert.equal(a.shown[to],hp)
  g.advance(1)
  assert.equal(a.shown[to],hp-2)
 }
})
test('VB2-005 · no eligible target plays normally without hitting a fallback',()=>{
 const g=new Match([card(5)]),a=g.arena
 play(g)
 assert.ok(!g.choosing&&!g.casting)
 assert.equal(a.row(0).length,5)
 assert.equal(g.hand.mana,3)
 assert.equal(a.tracks.length,0)
})
test('VB2-071 · any creature, no heroes, cancel, cloak, shields and no spell bonus',()=>{
 const g=new Match([card(71)]),a=g.arena
 play(g)
 assert.ok(g.cancelCry())
 assert.equal(g.hand.mana,6)
 assert.equal(g.hand.cards.length,1)
 for(const shield of [true,false]){
  const h=new Match([card(71)]),b=h.arena,ally=b.row(0)[0],enemy=b.row(1)[0]
  h.states.grant(ally,{spellPower:4,divine:shield})
  h.states.grant(enemy,{cloak:true})
  play(h)
  for(const id of [b.ownHero,b.enemyHero,enemy])assert.ok(!h.chooseCry(id))
  assert.ok(h.chooseCry(ally))
  h.advance(220)
  assert.equal(b.shown[ally],shield?4:3)
  assert.ok(!h.states.get(ally).divine)
 }
})
test('VB2-078 · inclusive power, temporary boosts, lethal contact and reflow',()=>{
 const g=new Match([card(78)]),a=g.arena
 const [weak,strong,small]=a.row(1)
 play(g)
 assert.equal(a.power(strong),5)
 assert.ok(!g.chooseCry(weak))
 g.states.boost(small,1)
 assert.ok(!g.chooseCry(small))
 g.states.boost(small,2)
 assert.equal(a.power(small),5)
 assert.ok(g.chooseCry(small))
 g.advance(3000)
 assert.ok(!a.row(1).includes(small))
 assert.ok(g.needsLayout)
})
test('direct spell · health ceiling and side filter, malformed filters rejected',()=>{
 const edit=patch(41),s=edit.recipe.effects[0].steps[0]
 s.filter={side:'enemy',health:'full',limit:{stat:'health',op:'max',value:4}}
 const c=catalog(imported(edit),id).at(-1),g=new Match([c]),a=g.arena
 layout(g)
 const [first,second,third]=a.row(1)
 a.hurt(third,1)
 for(const i of [a.row(0)[0],second,third,a.enemyHero])assert.ok(!g.cast(1,i))
 assert.ok(g.cast(1,first))
 g.advance(3000)
 assert.equal(a.shown[first],1)
 for(const bad of [{stat:'attack'},{value:0},{value:100},{op:'equal'},{unknown:1}]){
  s.filter.limit={stat:'health',op:'max',value:3,...bad}
  assert.throws(()=>imported(edit))
 }
 delete s.filter.limit
 s.target='randomEnemy'
 assert.throws(()=>imported(edit))
})

test('VB2-013/068 · death benefits the owner after turn reversal, respects silence and healing cap',()=>{
 for(const n of [13,68])for(const muted of [false,true]){
  const g=new Match([]),a=g.arena
  g.startDuel(Array(7).fill(card(n)),Array(8).fill(card(42)))
  g.hand.setMana(10)
  play(g)
  assert.ok(g.turn())
  layout(g)
  const to=a.row(1)[0],hero=a.enemyHero
  assert.equal(!!g.states.get(to).taunt,n===13)
  a.hurtHero(hero,2)
  const hp=a.shown[hero]
  g.states.grant(hero,{armor:1})
  if(muted)g.states.silence(to)
  g.hand.setMana(10)
  assert.ok(g.cast(1,to))
  for(let i=0;i<10;i++)g.advance(500)
  assert.equal(a.shown[to],0)
  assert.equal(g.states.get(hero).armor,!muted&&n===13?4:1)
  assert.equal(a.shown[hero],hp+(!muted&&n===68?2:0))
  assert.equal(g.states.get(a.ownHero).armor??0,0)
 }
})

test('VB2-046 · stacks on wounded creatures, excludes heroes and clears on silence',()=>{
 const growth=card(46),g=new Match([growth,growth]),a=g.arena
 layout(g)
 g.hand.setMana(10)
 assert.equal(g.cast(1,a.ownHero),false)
 assert.equal(g.cast(1,a.enemyHero),false)
 const to=a.row(1).find(id=>a.shown[id]>1),max=a.maxHealth(to)
 a.hurt(to,1)
 const hp=a.shown[to]
 for(const i of [1,2]){
  assert.ok(g.cast(i,to))
  assert.equal(a.maxHealth(to),max+3*i)
  assert.equal(a.shown[to],hp+3*i)
  assert.equal(a.availableHealing(to,99),max-hp)
  g.advance(2000)
 }
 g.states.silence(to)
 assert.equal(a.maxHealth(to),max)
 assert.equal(a.shown[to],max)
})

test('multiple keywords and both chains survive import, summon and turn reversal',()=>{
 const patch13=patch(13),r=patch13.recipe
 r.keywords.push('rush','lifesteal','windfury')
 r.effects.unshift({when:'enter',steps:[{action:'armor',target:'ownHero',amount:2},{action:'heal',target:'ownHero',amount:1}]})
 r.effects[1].steps.push({action:'heal',target:'ownHero',amount:2},{action:'draw',target:'deck',amount:1},{action:'damage',target:'randomEnemy',amount:1})
 const c=catalog(imported(patch13),id).at(-1)
 assert.equal(cardText(c).match(/Предсмертный хрип/g).length,1)
 for(const muted of [false,true]){
  const g=new Match([]),a=g.arena
  g.startDuel(Array(10).fill(c),Array(10).fill(card(42)))
  const h=a.ownHero,owner=g.duel.active
  a.hurtHero(h,5)
  const hp=a.shown[h]
  g.hand.setMana(10)
  play(g)
  const to=a.row(0)[0]
  for(const k of r.keywords)assert.equal(g.states.get(to)[k],true,k)
  assert.equal(g.states.get(h).armor,2)
  assert.equal(a.shown[h],hp+1)
  assert.ok(g.turn())
  layout(g)
  const deck=owner.remaining,enemy=a.shown[a.ownHero]
  if(muted)g.states.silence(to)
  g.hand.setMana(10)
  assert.ok(g.cast(1,to))
  for(let i=0;i<12;i++)g.advance(500)
  assert.equal(g.states.get(h).armor,muted?2:5)
  assert.equal(a.shown[h],hp+(muted?1:3))
  assert.equal(owner.remaining,deck-(muted?0:1))
  assert.equal(a.shown[a.ownHero],enemy-(muted?0:1))
 }
})
test('battlecry · preceding actions wait for target confirmation and resolve once',()=>{
 for(const n of [62,71]){
  const edit=patch(n)
  edit.recipe.effects[0].steps.unshift({action:'armor',target:'ownHero',amount:2})
  const g=new Match([catalog(imported(edit),id).at(-1)]),a=g.arena
  const to=a.row(0)[1]
  a.hurt(to,2)
  const hp=a.shown[to],armor=g.states.get(a.ownHero).armor??0
  play(g)
  assert.ok(g.choosing)
  assert.equal(g.states.get(a.ownHero).armor??0,armor)
  assert.ok(g.chooseCry(to))
  g.advance(3000)
  assert.equal(g.states.get(a.ownHero).armor,armor+2)
  assert.equal(a.shown[to],hp+(n===62?2:-1))
 }
})

test('VB2-079 · surcharge follows the opponent, rechecks mana and ends with the source',()=>{
 const tax=card(79),spell=card(41),g=new Match([]),a=g.arena
 g.startDuel(Array(9).fill(tax),Array(9).fill(spell))
 const owner=g.hand
 g.hand.setMana(10)
 play(g)
 assert.equal(owner.cost(spell),spell.cost)
 assert.ok(g.turn())
 layout(g)
 const source=a.row(1)[0]
 assert.equal(g.hand.cost(tax),tax.cost)
 assert.equal(g.hand.cost(spell),spell.cost+1)
 assert.equal(g.hand.cost({...spell,cost:0}),1)
 g.hand.setMana(spell.cost)
 assert.equal(g.cast(1,source),false)
 g.hand.setMana(10)
 assert.ok(g.cast(1,source))
 assert.equal(g.hand.mana,9-spell.cost)
 g.advance(2500)
 g.states.silence(source)
 assert.equal(g.hand.cost(spell),spell.cost)
})

test('spell price auras add on opposite sides and recalculate after death',()=>{
 const g=new Match([card(41)]),a=g.arena,spell=card(41)
 const [one,two]=a.row(1),ally=a.row(0)[0]
 for(const unit of [one,two])g.states.grant(unit,card(79).abilities)
 assert.equal(g.hand.cost(spell),spell.cost+2)
 g.states.grant(ally,{aura:{kind:'discount',amount:2}})
 assert.equal(g.hand.cost(spell),spell.cost)
 a.destroy(one)
 assert.equal(g.hand.cost(spell),spell.cost-1)
 a.destroy(two)
 assert.equal(g.hand.cost(spell),Math.max(1,spell.cost-2))
})

test('VB2-090 · direct spells on either side fail without spending, battlecries and area hits still land',()=>{
 const leviathan=card(90)
 assert.ok(leviathan.abilities.ward&&leviathan.abilities.taunt)
 const g=new Match([card(71),card(46),card(41),autoCard('damage','enemyUnits',1)]),a=g.arena
 g.reset(4,4,4)
 const enemy=a.row(1)[0],ally=a.row(0)[0]
 for(const to of [ally,enemy])g.states.grant(to,leviathan.abilities)
 layout(g)
 g.hand.setMana(10)
 for(const to of [ally,enemy]){
  assert.equal(g.cast(2,to),false)
  assert.equal(g.cast(3,to),false)
 }
 assert.equal(g.hand.mana,10)
 const hp=a.shown[enemy]
 play(g)
 assert.ok(g.chooseCry(enemy))
 g.advance(2500)
 assert.equal(a.shown[enemy],hp-1)
 layout(g)
 assert.ok(g.cast(4))
 g.advance(2500)
 assert.equal(a.shown[enemy],hp-2)
 g.states.silence(ally)
 layout(g)
 g.hand.setMana(10)
 assert.ok(g.cast(2,ally),g.reason(2))
})
