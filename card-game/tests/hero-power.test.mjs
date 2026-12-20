import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {heroSlot,manaBox} from '../src/arena/heroHud.ts'
import {board,read,device} from '../src/arena/layout.ts'
import {powerTargets} from '../src/arena/heroPower.ts'
import {actions,execute,layout,observe,settle} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

const unit={kind:'creature',name:'Отряд',health:4,attack:1,art:'06',cost:9,description:''}
function game(faction){
  const g=new Match([])
  const deck=Array(30).fill(unit)
  g.startDuel(deck,deck,()=>0,[faction,faction])
  layout(g)
  return g
}

test('armor stacks once per own turn, independent of the other seat',()=>{
  const g=game('legions'),a=g.arena
  assert.equal(g.usePower(),false)
  assert.equal(g.hand.mana,1)
  g.hand.setMana(6)
  g.states.grant(a.ownHero,{armor:3})
  assert.ok(g.usePower())
  assert.equal(g.hand.mana,4)
  assert.equal(g.states.get(a.ownHero).armor,5)
  assert.equal(g.usePower(),false)
  assert.equal(g.hand.mana,4)
  assert.equal(g.played.length,0)
  assert.equal(actions(observe(g)).some(x=>x.kind==='power'),false)
  assert.ok(g.turn())
  assert.equal(g.player.powerUsed,false)
  assert.ok(g.turn())
  assert.ok(g.usePower())
  assert.equal(g.states.get(a.ownHero).armor,7)
})

test('targeted power rejects stale targets and respects stealth, armor and divine shields',()=>{
  const g=game('college'),a=g.arena
  const id=a.insert(unit,0)
  g.states.grant(id,{cloak:true})
  g.turn()
  layout(g)
  g.hand.setMana(2)
  assert.ok(!powerTargets(g).includes(id))
  assert.equal(g.usePower(id),false)
  assert.equal(g.usePower(999),false)
  assert.equal(g.hand.mana,2)
  g.states.grant(id,{cloak:false,divine:true})
  assert.ok(g.usePower(id))
  assert.ok(settle(g))
  assert.equal(a.shown[id],4)
  assert.equal(g.states.get(id).divine,false)
  g.turn()
  layout(g)
  g.states.grant(a.ownHero,{armor:1})
  assert.ok(g.usePower(a.ownHero))
  assert.ok(settle(g))
  assert.equal(a.shown[a.ownHero],30)
  assert.equal(g.states.get(a.ownHero).armor,0)
})
test('healing caps at maximum health and triggers normal healing reactions',()=>{
  const g=game('arcanum'),a=g.arena
  const id=a.insert(unit,0)
  a.hurt(id,1)
  g.hand.setMana(2)
  let restored
  a.onUnitHeal=(target,n)=>{restored=[target,n]}
  assert.ok(g.usePower(id))
  assert.equal(a.shown[id],4)
  assert.deepEqual(restored,[id,1])
  assert.equal(g.hand.mana,0)
  g.turn()
  g.hand.setMana(2)
  a.hurt(a.enemyHero,5)
  assert.ok(g.usePower(a.enemyHero))
  assert.equal(a.shown[a.enemyHero],27)
})
test('AI evaluates all three powers, including lethal, without using live resources',()=>{
  for(const faction of ['legions','college','arcanum']){
    const g=game(faction),a=g.arena
    g.turn()
    g.hand.setMana(2)
    a.hurt(a.enemyHero,29)
    a.hurt(a.ownHero,4)
    const line=plan(observe(g))
    assert.equal(line.lethal,faction==='college')
    assert.equal(line.steps[0]?.kind,'power')
    assert.equal(g.hand.mana,2)
    assert.ok(execute(g,line.steps[0],layout(g)))
    assert.ok(settle(g,line.steps[0]))
    assert.equal(g.hand.mana,0)
    if(faction==='arcanum')assert.equal(a.shown[a.ownHero],28)
    if(faction==='college')assert.equal(a.shown[a.enemyHero],0)
  }
})
test('default weapon and power slots fit beside both portraits and clear mana',()=>{
  for(const [w,h] of [[1896,932],[1366,768],[390,844],[320,640]]){
    for(const hand of [1,5,10]){
      const b=board(w,h,{...read(null,device(w,h)),hand})
      for(const side of b.sides){
        const left=heroSlot(b,side,'weapon'),right=heroSlot(b,side,'power')
        const mana=manaBox(b,side)
        assert.ok(mana.x-mana.width/2>right.x+right.r)
        assert.ok(side.side?mana.y<b.mid:mana.y>b.mid)
        if(!side.side&&mana.y+mana.height/2>b.hand.field){
          assert.ok(mana.x-mana.width/2>b.cards.at(-1).x+b.hand.width*.6)
        }
        assert.ok(left.x+left.r<side.x-b.hero)
        assert.ok(right.x-right.r>side.x+b.hero)
        assert.ok(right.x+right.r<w)
      }
    }
  }
})

test('mana clears powers and decks with a full hand in all three profiles',()=>{
  for(const [w,h] of [[320,640],[390,844],[1024,768],[1366,768],[1896,932]]){
    for(const kind of ['A','B','C']){
      const b=board(w,h,{...read(null,device(w,h)),kind,hand:10})
      for(const s of b.sides){
        const m=manaBox(b,s),p=heroSlot(b,s,'power')
        const deck=Math.min(b.phone?w*.089:b.rail*.48,b.hero*.96)*b.settings.deck/100
        const x=b.phone?w*(b.flank ? .918 : .082):w-b.rail*.5
        assert.ok(Math.abs(m.x-x)>m.width/2+deck*.52||Math.abs(m.y-s.y)>m.height/2+deck*.75+6)
        assert.ok(Math.abs(m.x-p.x)>m.width/2+p.r||Math.abs(m.y-p.y)>m.height/2+p.r)
      }
    }
  }
})
