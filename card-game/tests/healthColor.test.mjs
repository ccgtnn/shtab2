import test from 'node:test'
import assert from 'node:assert/strict'
import {healthColor} from '../src/scene/statLayout.ts'
import {Arena} from '../src/animation/arena.ts'
import {Reaction} from '../src/animation/reaction.ts'
import {defaults,desktop,restore} from '../src/heroes/settings.ts'
import {arenaDisc} from '../src/scene/tokenCanvas.ts'

test('only current and base health determine the ink, even below a boosted maximum',()=>{
  for(const maxHP of [35,50]){
    const stats={hp:32,baseHP:30,maxHP}
    const ink=()=>healthColor(stats.hp,stats.baseHP)
    assert.equal(ink(),'#62ff91')
    stats.hp=30
    assert.equal(ink(),'#ffffff')
    stats.hp=29
    assert.equal(ink(),'#ff5252')
    stats.baseHP=29
    assert.equal(ink(),'#ffffff')
    stats.baseHP=25
    assert.equal(ink(),'#62ff91')
  }
})

test('wounds, heroes and summoned units have independent mutable bases by stable ID',()=>{
  const a=new Arena(2)
  a.reset(2,[0])
  assert.equal(a.shown[0],1)
  assert.equal(a.baseHP[0],4)
  const card=Object.freeze({kind:'creature',health:6,attack:2})
  const id=a.insert(card,0)
  assert.equal(a.baseHP[id],6)
  a.baseHP[id]=5
  a.baseHP[a.ownHero]=35
  assert.equal(healthColor(a.shown[id],a.baseHP[id]),'#62ff91')
  assert.equal(healthColor(a.shown[a.ownHero],a.baseHP[a.ownHero]),'#ff5252')
  assert.equal(a.baseHP[a.enemyHero],30)
  assert.equal(card.health,6)
  a.reset()
  assert.deepEqual(a.baseHP,a.shown)
  assert.notEqual(a.baseHP,a.shown)
})

test('profile migration and replay preserve the independently edited base',()=>{
  for(const preset of [defaults,desktop]){
    const s=restore({hp:25,maxHP:35,reaction:'heal',amount:7},preset)
    assert.equal(s.baseHP,preset.baseHP)
    const track=new Reaction()
    track.start(s,0)
    const ink=now=>healthColor(track.sample(now,false).stats.hp,s.baseHP)
    assert.equal(ink(0),'#ff5252')
    assert.equal(ink(.3),'#62ff91')
    s.baseHP=32
    assert.equal(ink(.3),'#ffffff')
    assert.equal(s.hp,25)
    assert.equal(restore(JSON.parse(JSON.stringify(s)),preset).baseHP,32)
  }
})

test('arena discs render contrasting health digits without changing attack ink',()=>{
  const ctx={beginPath(){},arc(){},fill(){},stroke(){},strokeText(){},fillText(){this.ink=this.fillStyle}}
  for(const base of [31,30,29]){
    arenaDisc(ctx,30,'#a8263b',94,healthColor(30,base))
    assert.equal(ctx.ink,healthColor(30,base))
  }
  arenaDisc(ctx,2,'#a2520e')
  assert.equal(ctx.ink,'#ffffff')
})
