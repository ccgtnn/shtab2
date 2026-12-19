import test from 'node:test'
import assert from 'node:assert/strict'
import {applyActionDefaults,preset,validActionFx} from '../src/domain/actionFx.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'

const id='VB-12345678'
const patch=n=>structuredClone(prototypeFor(cards[n-1]))
function arena(edit){
  const card=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:edit}})))
  const g=new Match([card,card])
  g.layout(390,844,read(null,'phone'))
  g.hand.setMana(10)
  return g
}
test('Action defaults follow the selected branch without altering saved cards',()=>{
  const r=patch(21).recipe
  r.effects[0].steps[0].then[0].fx=preset('ice')
  const next=applyActionDefaults(r,{damage:preset('fire'),freeze:preset('ice')})
  const branch=next.effects[0].steps[0]
  assert.equal(branch.then[0].fx.visual,'ice')
  assert.equal(branch.else[0].fx.visual,'ice')
  assert.equal(r.effects[0].steps[0].else[0].fx,undefined)
  assert.ok(validRecipe(next))
})
test('Action effects reject unsafe colors, malformed duration, sound and unrelated steps',()=>{
  for(const item of [{color:'red'},{sound:'unknown'},{ms:249},{ms:1801},{ms:300.2},{alpha:1}]){
    assert.ok(!validActionFx({...preset('heal'),...item}))
  }
  const r=patch(42).recipe
  r.effects[0].steps=[{action:'armor',target:'ownHero',amount:3,fx:preset('ice')}]
  assert.ok(!validRecipe(r))
})
for(const visual of ['fire','ice'])test('Damage occurs at configured contact · '+visual,()=>{
  const edit=patch(42)
  edit.recipe.effects[0].steps[0].fx={...preset(visual),ms:1180}
  const g=arena(edit),a=g.arena,to=a.enemyHero,hp=a.shown[to]
  assert.ok(g.cast(1,to))
  assert.equal(a.tracks[0].pulse.fx.visual,visual)
  g.advance(1179)
  assert.equal(a.shown[to],hp)
  g.advance(1)
  assert.equal(a.shown[to],hp-6)
  assert.ok(!g.states.get(to).freeze)
})
test('Freeze uses its own clock and does not inflict damage',()=>{
  const edit=patch(21)
  edit.recipe.effects[0].steps[0].else[0].fx=preset('ice')
  const g=arena(edit),a=g.arena,to=a.row(1)[0],hp=a.shown[to]
  assert.ok(g.cast(1,to))
  g.advance(699)
  assert.ok(!g.states.get(to).freeze)
  g.advance(1)
  assert.ok(g.states.get(to).freeze)
  assert.equal(a.shown[to],hp)
})
test('Healing targets actual recipients and skips full health',()=>{
  const e=patch(42)
  e.recipe.effects[0].steps=[{action:'sequence',target:'free',steps:[{op:'restore',amount:3,fx:preset('heal')}]}]
  const g=arena(e),a=g.arena,events=[]
  a.onAbility=(...args)=>events.push(args)
  a.hurtHero(a.ownHero,2)
  assert.ok(g.cast(1))
  assert.equal(events[0][2],a.ownHero)
  assert.ok(g.cast(2))
  assert.equal(events.length,1)
})
test('Custom mass freeze lands on all eligible enemies at the same moment',()=>{
  const e=patch(42)
  e.recipe.effects[0].steps=[{action:'freezeGroup',target:'free',scope:'units',fx:preset('ice')}]
  const g=arena(e),a=g.arena,ids=a.row(1)
  assert.ok(g.cast(1))
  assert.equal(a.tracks.length,ids.length)
  g.advance(699)
  assert.ok(ids.every(id=>!g.states.get(id).freeze))
  g.advance(1)
  assert.ok(ids.every(id=>g.states.get(id).freeze))
})
