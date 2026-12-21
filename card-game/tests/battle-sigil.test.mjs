import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {samples} from '../src/arena/spells.ts'
import {factions} from '../src/domain/factions.ts'
import {sigils} from '../src/shared/sigils.ts'
import {spellCue,sealFrame} from '../src/animation/spellCue.ts'

test('one distinct seal per active faction, bounded and sampled on the arena clock',()=>{
  const active=Object.keys(factions).filter(f=>factions[f].paths.length)
  assert.equal(new Set(active.map(f=>sigils[f])).size,8)
  assert.equal(new Set(active.map(f=>JSON.stringify(sealFrame(f,.18)))).size,8)
  for(const f of active){
    assert.equal(sealFrame(f,-1),undefined)
    assert.equal(sealFrame(f,.8),undefined)
    for(let i=0;i<70;i++){
      const frame=sealFrame(f,i/100)
      assert(frame.alpha>=0&&frame.alpha<=1&&frame.size<=1)
      assert.deepEqual(frame,sealFrame(f,i/100))
    }
  }
  for(const f of ['depths','neutral'])assert.equal(sealFrame(f,.2),undefined)
})

test('only an accepted spell starts a cue, using the caster not the borrowed card',()=>{
  const spell={kind:'spell',art:'bolt',...samples.bolt,faction:'college'}
  const g=new Match([spell])
  const deck=Array(30).fill(spell)
  g.startDuel(deck,deck,()=>.2,['growth','sun'])
  g.hand.setMana(6)
  g.layout(390,844,read(null,'phone'))
  const cue=spellCue()
  cue.reset(g.played)
  const sample=t=>cue.sample(g.played,g.arena.ownHero,()=>g.factionFor(true),t)
  assert.equal(g.cast(g.hand.cards[0].id,g.arena.ownHero),false)
  assert.equal(sample(1),undefined)
  assert(g.cast(g.hand.cards[0].id,g.arena.enemyHero))
  assert.equal(sample(2).home,'growth')
  assert.deepEqual(sample(2.25),sample(2.25))
  assert.equal(sample(3),undefined)
  assert.equal(sample(5),undefined)
  cue.reset(g.played)
  assert.equal(sample(6),undefined)
})

test('no stale spell after a hand change or an unrelated play, no secret identity lookup',()=>{
  const cue=spellCue(),entries=[]
  const sample=t=>cue.sample(entries,1,()=> 'sun',t)
  entries.push({owner:1,hidden:true,card:{kind:'spell',get faction(){throw Error('hidden')}}})
  assert.equal(sample(0).home,'sun')
  cue.reset(entries)
  assert.equal(sample(.2),undefined)
  entries.push({owner:2,card:{kind:'spell'}})
  assert.equal(sample(.3),undefined)
  entries.push({owner:1,card:{kind:'creature'}})
  assert.equal(sample(.4),undefined)
})

test('the crest rises beyond the hero, flares, then dissolves within the cast',()=>{
  for(const home of Object.keys(factions).filter(f=>factions[f].paths.length)){
    const at=t=>sealFrame(home,t)
    assert.equal(at(0).bloom,0)
    assert(at(.28).bloom>.95)
    assert(at(.28).flash>at(.55).flash)
    assert(at(.62).rise>at(.3).rise)
    assert(at(.71).alpha<.01)
    for(let i=0;i<72;i++){
      const f=at(i/100)
      assert(f.rise>=100&&f.rise<=198)
      assert(f.flash>=0&&f.flash<=1)
    }
  }
})
