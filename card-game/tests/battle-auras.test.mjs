import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'
import {read} from '../src/arena/layout.ts'
import {acceptsCry} from '../src/arena/battlecry.ts'

const deck=catalog()
const find=name=>deck.find(c=>c.name===name)
const spore=find('Споровый резонатор'),wolf=find('Вожак гончих'),rhino=find('Панцирник пустошей')
function setup(n=2){
  const g=new Match(deck)
  g.reset(n,0,4)
  g.hand.setMana(10)
  return g
}
function play(g,card,slot,phone=false){
  const layout=()=>g.layout(phone?390:1280,phone?844:720,read(null,phone?'phone':'desktop'))
  g.hand.add(card)
  const b=layout(),p=g.field.expanded()[slot],id=g.hand.cards.at(-1).id
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(id,p,phone,b)&&g.drop(p,b))
  const unit=g.play.arriving
  layout()
  g.play.advance(1500)
  g.field.advance(1500)
  g.advance(1)
  return unit
}
test('adjacency follows row order through insertion, death and silence on a seven-unit phone board',()=>{
  const g=setup(5),a=g.arena
  const source=play(g,spore,2,true)
  const powers=()=>a.row(0).map(id=>a.power(id))
  assert.deepEqual(powers(),[3,7,0,4,4,1])
  const middle=play(g,wolf,3,true)
  assert.deepEqual(powers(),[3,7,0,3,2,4,1])
  a.destroy(middle)
  assert.equal(a.power(2),4)
  g.states.silence(1)
  assert.equal(a.power(1),7)
  g.states.silence(source)
  assert.equal(a.power(1),5)
  assert.equal(a.power(2),2)
})
test('two adjacent sources stack, never affect the opposing row, and a zero attack unit cannot strike',()=>{
  const g=setup(),a=g.arena
  const left=play(g,spore,0),right=play(g,spore,2)
  assert.equal(a.power(0),7)
  assert.equal(a.power(a.row(1)[0]),3)
  assert.ok(g.turn()&&g.turn())
  assert.ok(!g.canAttack(left)&&!g.attack(right,a.enemyHero))
  assert.ok(acceptsCry(g,find('Охотник на гигантов'),0))
  a.destroy(left)
  assert.ok(!acceptsCry(g,find('Охотник на гигантов'),0))
  assert.ok(g.attack(0,a.enemyHero))
  g.advance(1500)
  assert.equal(a.shown[a.enemyHero],19)
})
test('beast aura grants charge retroactively and to the source, silence cannot refund attacks',()=>{
  const g=setup(),a=g.arena
  const first=play(g,wolf,0)
  assert.ok(!g.canAttack(first))
  const source=play(g,rhino,1)
  assert.ok(g.canAttack(first)&&g.canAttack(source))
  assert.equal(a.power(source),3)
  assert.equal(a.power(first),1)
  const second=play(g,wolf,1)
  assert.equal(a.power(source),4)
  assert.equal(a.power(first),2)
  assert.equal(a.power(0),3)
  assert.ok(g.attack(first,a.enemyHero))
  g.advance(1500)
  g.states.silence(source)
  assert.ok(!g.canAttack(second))
  assert.equal(a.power(source),4)
  g.states.grant(source,rhino.abilities)
  assert.ok(!g.canAttack(first))
})
test('enemy aura changes retaliation, silence from a spell removes the source bonus',()=>{
  const g=setup(),a=g.arena
  const [target,source]=a.row(1)
  g.states.grant(source,spore.abilities)
  g.layout(1280,720,read(null))
  assert.ok(g.attack(1,target))
  g.advance(1400)
  assert.equal(a.shown[1],1)
  g.layout(1280,720,read(null))
  g.field.advance(500)
  g.hand.add(deck.find(c=>c.spell==='silence'))
  assert.ok(g.cast(1,source))
  g.advance(1600)
  assert.equal(a.power(a.row(1)[1]),2)
})

test('summoned cubs receive both Beast auras, losing the charge source restores fatigue',()=>{
  const g=setup(0),a=g.arena
  const leader=play(g,wolf,0),shell=play(g,rhino,1)
  const predator=find('Хищник разлома')
  const id=a.insert(predator,1,true)
  g.states.grant(id,predator.abilities)
  g.layout(1280,720,read(null))
  a.hurt(id,4)
  assert.ok(g.attack(id,a.row(1)[0]))
  g.advance(6000)
  g.layout(1280,720,read(null))
  g.field.advance(400)
  const cubs=a.row(0).filter(i=>i!==leader&&i!==shell)
  assert.equal(cubs.length,2)
  for(const cub of cubs){
    assert.equal(a.power(cub),3)
    assert.ok(g.canAttack(cub))
  }
  g.hand.add(deck.find(c=>c.spell==='silence'))
  assert.ok(g.cast(g.hand.cards[0].id,shell))
  g.advance(2500)
  for(const cub of cubs)assert.equal(g.readiness(cub),'tired')
})
test('a cancelled placement never breaks adjacency and new games clear all bonuses',()=>{
  const g=setup(),a=g.arena
  play(g,spore,1)
  g.hand.add(find('Ледяной осколок'))
  const b=g.layout(1280,720,read(null)),p=g.field.expanded()[1]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  assert.ok(g.aim(g.hand.cards[0].id,p,false,b)&&g.drop(p,b))
  g.play.advance(2000)
  assert.equal(a.power(0),5)
  assert.ok(g.cancelCry())
  assert.equal(a.power(0),5)
  g.reset()
  assert.equal(a.power(0),3)
})

test('charge and attack independently select friendly tribes, including untyped recipients only for all',()=>{
  for(const target of ['beast','spore','void','all']){
    const g=setup(0),a=g.arena
    const unit=tribe=>({...wolf,tribe,abilities:undefined})
    const recipients=['beast','spore','void',undefined].map((tribe,i)=>play(g,unit(tribe),i))
    const charge=play(g,{...unit('spore'),abilities:{aura:{kind:'beastCharge',target}}},4)
    const attack=play(g,{...unit('spore'),abilities:{aura:{kind:'otherBeasts',target,attack:2}}},5)
    for(const id of [...recipients,charge,attack]){
      const matches=target==='all'||a.card(id).tribe===target
      assert.equal(g.canAttack(id),matches)
      assert.equal(a.power(id),matches&&id!==attack?3:1)
    }
    assert.deepEqual(a.bonus(a.row(1)[0]),{attack:0,charge:false})
    g.states.silence(charge)
    for(const id of recipients)assert.equal(g.canAttack(id),false)
    a.destroy(attack)
    for(const id of recipients)assert.equal(a.power(id),1)
  }
})
