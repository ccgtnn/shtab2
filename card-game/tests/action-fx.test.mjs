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
  r.effects[0].steps=[{action:'draw',target:'deck',amount:3,fx:preset('ice')}]
  assert.ok(!validRecipe(r))
})
for(const visual of ['fire','ice','lightning'])test('Damage occurs at configured contact · '+visual,()=>{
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

import {Aftermath,impactAt} from '../src/arena/aftermath.ts'
import {applyCreatureRecipe} from '../src/domain/effects/creature.ts'
import {battleCards,actionKey} from '../src/workshop/fxDefaults.ts'

for(const visual of ['buff','debuff','shield','destroy','rattle','lightning']){
  test('Editor accepts preset · '+visual,()=>assert.ok(validActionFx(preset(visual))))
}
for(const [visual,attack] of [['buff',2],['debuff',-1]])test('Filtered group · '+visual,()=>{
  const e=patch(42)
  e.recipe.effects[0].steps=[{action:'groupStats',target:'allUnits',duration:'board',attack,health:0,filter:{side:'enemy',health:'any'}}]
  e.recipe=applyActionDefaults(e.recipe,{buff:preset('buff'),debuff:preset('debuff')})
  const g=arena(e),events=[],ids=g.arena.row(1)
  g.arena.onAbility=(fx,_,id,quiet)=>events.push([fx.visual,id,!!quiet])
  assert.ok(g.cast(1))
  assert.deepEqual(events,ids.map((id,i)=>[visual,id,i>0]))
})
test('Shield accompanies armor only when the sequence grants it',()=>{
  const e=patch(42)
  e.recipe.effects[0].steps=[{action:'sequence',target:'free',steps:[{op:'armor',amount:3,fx:preset('shield')}]}]
  const g=arena(e),events=[],hero=g.arena.ownHero
  const before=g.states.get(hero).armor??0
  g.arena.onAbility=(fx,_,to)=>events.push([fx.visual,to])
  assert.ok(g.cast(1))
  assert.deepEqual(events,[['shield',hero]])
  assert.equal(g.states.get(hero).armor,before+3)
})
test('Destroy announces only the chosen victim',()=>{
  const e=patch(42)
  e.recipe.effects[0].steps=[{action:'destroy',target:'chosenUnit',fx:preset('destroy')}]
  const g=arena(e),events=[],to=g.arena.row(1)[0]
  g.arena.onAbility=(fx,_,id)=>events.push([fx.visual,id])
  assert.ok(g.cast(1,to))
  assert.deepEqual(events,[['destroy',to]])
  assert.equal(g.arena.shown[to],0)
})
test('Death action defaults propagate into compiled abilities without changing the printed card',()=>{
  const recipe={version:3,keywords:[],auras:[],effects:[{when:'death',steps:[{action:'armor',target:'ownHero',amount:2}]}]}
  const card={kind:'creature',recipe}
  applyCreatureRecipe(card,recipe)
  const stored=globalThis.localStorage
  let copy
  try{
    globalThis.localStorage={getItem:k=>k===actionKey?JSON.stringify({rattle:preset('rattle'),shield:preset('shield')}):null}
    ;[copy]=battleCards([card])
  }finally{globalThis.localStorage=stored}
  assert.ok(validRecipe(copy.recipe))
  assert.equal(card.abilities.rattle.fx,undefined)
  assert.equal(copy.abilities.rattle.fx.visual,'rattle')
  const g=arena(patch(42)),a=g.arena,rows=[a.row(0),a.row(1)],to=rows[0][0],events=[]
  g.states.grant(to,{rattle:copy.abilities.rattle})
  a.onAbility=(fx,from,id)=>events.push([fx.visual,from,id])
  a.destroy(to)
  const wave=new Aftermath(g,rows)
  wave.advance(g,impactAt-1)
  assert.deepEqual(events,[])
  wave.advance(g,1)
  assert.deepEqual(events,[['rattle',to,to]])
})
test('All 94 prototypes accept shared effects and retain their original rules',()=>{
  const defaults={damage:preset('lightning'),freeze:preset('ice'),heal:preset('heal'),buff:preset('buff'),
    debuff:preset('debuff'),shield:preset('shield'),destroy:preset('destroy'),rattle:preset('rattle')}
  assert.equal(cards.length,94)
  for(const card of cards){
    const edit=structuredClone(prototypeFor(card))
    const original=edit.recipe
    edit.recipe=applyActionDefaults(original,defaults)
    assert.ok(validRecipe(edit.recipe),card.name)
    assert.deepEqual(JSON.parse(JSON.stringify(edit.recipe,(key,value)=>key==='fx'?undefined:value)),original,card.name)
    const loaded=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:edit}})))
    assert.deepEqual(loaded?.recipe,edit.recipe,card.name)
  }
})
test('Sandbox variants round trip, old profiles still work and foreign variants fail',()=>{
  for(const [visual,variant] of Object.entries({fire:'meteor',ice:'stream',lightning:'judgment',shield:'C',rattle:'B',destroy:'C',buff:'boost'})){
    const fx=preset(visual)
    assert.ok(validActionFx(fx))
    assert.ok(validActionFx({...fx,variant}))
    for(const bad of ['__proto__','fake',null,3])assert.ok(!validActionFx({...fx,variant:bad}))
  }
  assert.ok(!validActionFx({...preset('ice'),variant:'meteor'}))
})
test('Lightning visuals cannot change the recipient count or apply extra hits',()=>{
  for(const variant of ['bolt','chain','tempest','judgment','spark']){
    const e=patch(42)
    e.recipe.effects[0].steps[0].fx={...preset('lightning'),variant,ms:250}
    const g=arena(e),a=g.arena,to=a.enemyHero,hp=a.shown[to]
    assert.ok(g.cast(1,to))
    assert.equal(a.tracks.length,1)
    g.advance(249)
    assert.equal(a.shown[to],hp)
    g.advance(1)
    assert.equal(a.shown[to],hp-6)
  }
})
