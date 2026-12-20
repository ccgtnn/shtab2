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
for(const visual of ['fire','ice','lightning','freeze'])test('Damage occurs at configured contact · '+visual,()=>{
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
  const defaults={secret:preset('barrier'),burn:preset('burn'),damage:preset('lightning'),freeze:preset('ice'),heal:preset('heal'),buff:preset('buff'),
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
  for(const [visual,variant] of Object.entries({freeze:'blizzard',burn:'crown',fire:'meteor',ice:'stream',lightning:'judgment',shield:'C',rattle:'B',destroy:'C',buff:'boost'})){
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

import {volley,extraStart,animationSpan} from '../src/animation/actionTiming.ts'
const fxPair={...preset('fire'),extra:{at:'impact',effect:{...preset('shield'),ms:410,sound:'off'}}}
test('Two visual layers keep legacy defaults and reject recursive or malformed settings',()=>{
  assert.ok(validActionFx(fxPair))
  assert.equal(extraStart(fxPair),700)
  assert.equal(animationSpan(fxPair),1510)
  assert.equal(extraStart({...fxPair,extra:{...fxPair.extra,at:'start'}}),0)
  for(const extra of [null,{at:'other',effect:preset('heal')},{at:'start',effect:fxPair},{...fxPair.extra,bad:1}]){
    assert.equal(validActionFx({...fxPair,extra}),false)
  }
  for(const spread of [{mode:'wave',ms:0},{mode:'chain',ms:249},{mode:'x',ms:400},{mode:'wave',ms:50.1}]){
    assert.equal(validActionFx({...fxPair,spread}),false)
  }
})
test('Wave and relay use supplied recipient order, preserve origin and never edit the authored flight',()=>{
  const ids=[7,5,6]
  const relay={...fxPair,spread:{mode:'chain',ms:260}}
  const plan=volley(relay,9,ids)
  assert.deepEqual(plan.map(x=>[x.from,x.to,x.start,x.fx.ms]),[[9,7,0,700],[7,5,700,260],[5,6,960,260]])
  assert.equal(relay.ms,700)
  assert.deepEqual(volley({...fxPair,spread:{mode:'wave',ms:80}},9,ids).map(x=>x.start),[0,80,160])
  assert.deepEqual(volley(fxPair,9,ids).map(x=>x.start),[0,0,0])
  assert.deepEqual(volley(relay,9,[]),[])
})
for(const [mode,ms] of [['wave',100],['chain',300]])test('Group freeze lands at each contact · '+mode,()=>{
  const e=patch(42)
  const fx={...fxPair,spread:{mode,ms}}
  e.recipe.effects[0].steps=[{action:'freezeGroup',target:'free',scope:'units',fx}]
  const g=arena(e),a=g.arena,ids=a.row(1),launched=[]
  a.onAbilityLaunch=(_,from,to)=>launched.push([from,to])
  assert.ok(g.cast(1))
  assert.ok(ids.length>1)
  const hp=ids.map(i=>a.shown[i])
  g.advance(699)
  assert.ok(ids.every(id=>!g.states.get(id).freeze))
  g.advance(1)
  assert.ok(g.states.get(ids[0]).freeze)
  a.paused=true;g.advance(5000);a.paused=false
  for(const id of ids.slice(1)){
    g.advance(ms-1)
    assert.ok(!g.states.get(id).freeze)
    g.advance(1)
    assert.ok(g.states.get(id).freeze)
  }
  assert.deepEqual(launched,ids.map((id,i)=>[mode==='chain'&&i?ids[i-1]:a.ownHero,id]))
  assert.deepEqual(ids.map(i=>a.shown[i]),hp)
})
test('A second visual does not duplicate damage, including a large clock step',()=>{
  const edit=patch(42)
  edit.recipe.effects[0].steps[0].fx=fxPair
  const g=arena(edit),a=g.arena,to=a.enemyHero,hp=a.shown[to]
  assert.ok(g.cast(1,to))
  g.advance(5000)
  assert.equal(a.shown[to],hp-6)
})
test('Chained splash leaves a lethal first target and resolves equally at different frame rates',()=>{
  const run=frames=>{
    const edit=patch(44)
    edit.recipe.effects[0].steps[0].fx={...preset('lightning'),spread:{mode:'chain',ms:270}}
    const g=arena(edit),a=g.arena,ids=a.row(1),events=[]
    a.onAbilityLaunch=(_,from,to)=>events.push(['start',from,to])
    assert.ok(g.cast(1,ids[1]))
    for(const dt of frames)g.advance(dt,(hit,impact)=>{if(impact)events.push(['hit',hit.to])})
    assert.equal(a.shown[ids[1]],0)
    assert.equal(events.filter(x=>x[0]==='hit').length,3)
    assert.deepEqual(events.filter(x=>x[0]==='start').map(x=>x.slice(1)),[[a.ownHero,ids[1]],[ids[1],ids[0]],[ids[0],ids[2]]])
    return [events,ids.map(i=>a.shown[i]),g.casting]
  }
  assert.deepEqual(run([2400]),run(Array(240).fill(10)))
})
test('Reset cancels pending launches and the next match has no leftover contacts',()=>{
  const edit=patch(24)
  edit.recipe.effects[0].steps[0].fx={...preset('ice'),spread:{mode:'wave',ms:500}}
  const g=arena(edit),a=g.arena,launched=[]
  a.onAbilityLaunch=(_,from,to)=>launched.push([from,to])
  assert.ok(g.cast(1))
  g.advance(200)
  g.reset(4,2,7)
  g.advance(5000)
  assert.equal(launched.length,1)
  assert.ok(a.row(1).every(i=>!g.states.get(i).freeze))
  assert.ok(!g.casting)
})

import {extraCue} from '../src/animation/actionTiming.ts'
test('paired destruction sound starts with its second layer, projectile impacts keep the flight delay',()=>{
  assert.equal(extraCue({...preset('destroy'),variant:'ice'}),0)
  assert.equal(extraCue(preset('fire')),700)
  assert.equal(extraCue({...preset('fire'),sound:'destroy'}),700)
})

test('burn action only lights changed targets, with a single audible cue per group',()=>{
  const e=patch(34),fx={...preset('burn'),variant:'embers',extra:{at:'impact',effect:{...preset('burn'),variant:'veil',sound:'off'}}}
  e.recipe=applyActionDefaults(e.recipe,{burn:fx})
  const g=arena(e),a=g.arena,ids=a.row(1),events=[]
  g.states.grant(ids[0],{barrier:true})
  a.hurt(ids[1],a.shown[ids[1]]-1)
  a.onAbility=(effect,source,to,quiet)=>events.push([effect,source,to,quiet])
  assert.ok(g.cast(1))
  assert.deepEqual(events,[])
  g.advance(5000)
  const live=a.row(1).filter(id=>id!==ids[0])
  assert.ok(live.length>1)
  assert.deepEqual(events,live.map((id,i)=>[fx,a.ownHero,id,i>0]))
  assert.equal(g.states.get(ids[0]).burn??0,0)
  for(const id of live)assert.equal(g.states.get(id).burn,1)
})

test('burn battlecry uses the summoned unit as source and respects explicit styling',()=>{
  const e=patch(36),fx={...preset('burn'),variant:'crown',sound:'off'}
  e.recipe.effects[0].steps[0].fx=fx
  e.recipe=applyActionDefaults(e.recipe,{burn:preset('fire')})
  const g=arena(e),a=g.arena,events=[]
  const layout=()=>g.layout(390,844,read(null,'phone'))
  const b=layout(),p=g.field.expanded()[0]
  g.motion.place(g.hand.cards,b.hand,b.cards)
  a.onAbility=(effect,source,to,quiet)=>events.push([effect,source,to,quiet])
  assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
  layout()
  g.play.advance(5000)
  g.advance(1)
  const ids=[a.enemyHero,...a.row(1)]
  assert.deepEqual(events,ids.map((id,i)=>[fx,a.row(0)[0],id,i>0]))
  for(const id of ids)assert.equal(g.states.get(id).burn,2)
})

test('burn visual on a damage step never grants burning',()=>{
  const e=patch(42)
  e.recipe.effects[0].steps[0].fx=preset('burn')
  const g=arena(e),to=g.arena.enemyHero
  assert.ok(g.cast(1,to))
  g.advance(5000)
  assert.equal(g.states.get(to).burn??0,0)
})

test('chains are cosmetic on a regular spell, including the second layer',()=>{
  const e=patch(42)
  const fx={...preset('silence'),variant:'B',extra:{at:'impact',effect:{...preset('silence'),variant:'C',sound:'off'}}}
  e.recipe.effects[0].steps[0].fx=fx
  const g=arena(e),id=g.arena.row(1)[0]
  g.states.grant(id,{divine:true,taunt:true})
  const before=g.arena.shown[id]
  assert.ok(g.cast(1,id))
  assert.deepEqual(g.arena.tracks[0].pulse.fx,fx)
  g.advance(2000)
  assert.equal(g.arena.shown[id],before)
  assert.ok(g.states.get(id).taunt&&!g.states.get(id).silenced)
})

test('a configured silence strips protection before damage at exactly one contact',()=>{
  for(const variant of ['A','B','C']){
    const fx={...preset('silence'),variant,ms:840}
    const g=arena({template:'silence',rules:{spell:'silence',damage:1,fx}})
    const to=g.arena.row(1)[0],before=g.arena.shown[to],launches=[]
    g.states.grant(to,{divine:true,taunt:true})
    g.arena.onAbilityLaunch=(...event)=>launches.push(event)
    assert.equal(g.cast(1,g.arena.enemyHero),false)
    assert.ok(g.cast(1,to))
    assert.deepEqual(launches,[[fx,g.arena.ownHero,to,false]])
    g.advance(839)
    assert.ok(g.states.get(to).divine)
    assert.equal(g.arena.shown[to],before)
    g.advance(1)
    assert.ok(g.states.get(to).silenced&&g.states.get(to).suppressed)
    assert.equal(g.arena.shown[to],before-1)
    g.advance(2500)
    assert.equal(g.arena.shown[to],before-1)
  }
})

test('silence settings reject foreign variants and stay separate from regular damage',async()=>{
  const {battleCards,actionKey}=await import('../src/workshop/fxDefaults.ts')
  const {toRules}=await import('../src/domain/abilityBuilder.ts')
  const fx={...preset('silence'),variant:'A'}
  const card=arena({template:'silence',rules:{spell:'silence',damage:2,fx}}).deck[0]
  assert.deepEqual(toRules(card),{spell:'silence',damage:2,fx})
  assert.throws(()=>arena({template:'silence',rules:{spell:'silence',damage:2,fx:{...fx,variant:'meteor'}}}))
  assert.throws(()=>arena({template:'spark',rules:{spell:'spark',damage:2,fx}}))
  const saved=globalThis.localStorage,shared={...fx,variant:'C'}
  try{
    globalThis.localStorage={getItem:k=>k===actionKey?JSON.stringify({silence:shared}):null}
    const plain=arena({template:'silence'}).deck[0]
    const [own,other,spark]=battleCards([card,plain,arena({template:'spark'}).deck[0]])
    assert.deepEqual(own.fx,fx)
    assert.deepEqual(other.fx,shared)
    assert.equal(plain.fx,undefined)
    assert.equal(spark.fx,undefined)
  }finally{globalThis.localStorage=saved}
})

for(const variant of ['shell','wave','blizzard','volley']){
  test('Freeze art preserves the random limit, barrier and contact · '+variant,()=>{
    const e=patch(24)
    const fx={...preset('freeze'),variant,ms:920,extra:{at:'impact',effect:{...preset('freeze'),variant:'shell',sound:'off'}}}
    e.recipe=applyActionDefaults(e.recipe,{freeze:fx})
    const g=arena(e),a=g.arena,ids=a.row(1),hp=a.shown.slice()
    g.states.grant(ids[0],{barrier:true})
    g.random=()=>.5
    assert.ok(g.cast(1))
    const chosen=a.tracks.map(h=>h.to)
    assert.equal(new Set(chosen).size,3)
    assert.ok(!chosen.includes(ids[0]))
    assert.ok(a.tracks.every(h=>h.pulse.fx.variant===variant))
    g.advance(919)
    assert.ok(ids.every(id=>!g.states.get(id).freeze))
    g.advance(1)
    g.advance(3000)
    for(const id of ids)assert.equal(!!g.states.get(id).freeze,chosen.includes(id))
    assert.deepEqual(a.shown,hp)
  })
}

test('Freeze shell uses the workshop crack at contact and clears after the tail',async()=>{
  const {stateActionPhase}=await import('../src/scene/states/model.ts')
  for(const ms of [250,700,1800]){
    assert.equal(stateActionPhase(0,ms).level,0)
    assert.equal(stateActionPhase(ms,ms).level,1)
    assert.equal(stateActionPhase(ms,ms).burst,0)
    assert.ok(stateActionPhase(ms+100,ms).burst>0)
    assert.equal(stateActionPhase(ms+400,ms).level,0)
  }
})

test('rune settings stay local to each layer and reject malformed imports',()=>{
  const fx={...preset('barrier'),barrierPower:100,barrierSpeed:0,guardVoice:'C'}
  const effect={...fx,barrierPower:0,barrierSpeed:200,guardVoice:'A'}
  assert.ok(validActionFx({...fx,extra:{at:'impact',effect}}))
  for(const invalid of [{barrierPower:101},{barrierPower:-1},{barrierSpeed:201},{barrierSpeed:1.5},
    {barrierPower:null},{visual:'shield'},{guardVoice:'D'},{sound:'off'},{unknown:true}]){
    assert.ok(!validActionFx({...fx,...invalid}))
    assert.ok(!validActionFx({...fx,extra:{at:'start',effect:{...effect,...invalid}}}))
  }
  assert.ok(validActionFx({...preset('shield'),guardVoice:'B'}))
})

test('secret remains hidden until threshold, then both layers follow the original hero',()=>{
  const e=patch(26),fx={...preset('barrier'),guardVoice:'B',barrierPower:73,barrierSpeed:125,
    extra:{at:'impact',effect:{...preset('shield'),sound:'off'}}}
  e.recipe=applyActionDefaults(e.recipe,{secret:fx})
  const g=arena(e),a=g.arena,events=[]
  const deck=Array(10).fill(g.deck[0])
  g.startDuel(deck,deck)
  const owner=a.ownHero
  a.onAbility=(effect,from,to)=>events.push([effect,from,to,g.played[0].hidden,g.states.get(owner).damageGuard])
  g.hand.setMana(10)
  assert.ok(g.cast(g.hand.cards[0].id))
  assert.ok(g.played[0].hidden)
  assert.ok(g.turn())
  assert.equal(a.enemyHero,owner)
  a.hurtHero(a.ownHero,22)
  a.hurtHero(owner,21)
  assert.deepEqual(events,[])
  a.hurtHero(owner,1)
  assert.deepEqual(events,[[fx,owner,owner,undefined,true]])
  assert.equal(g.states.damage(owner,3,8).hp,0)
  assert.ok(g.turn())
  assert.equal(g.states.damage(owner,3,8).hp,3)
  assert.equal(events.length,1)
})

test('lethal damage and session reset never reveal a configured secret',()=>{
  const e=patch(26)
  e.recipe.effects[0].steps[0].fx=preset('barrier')
  const g=arena(e)
  g.arena.onAbility=()=>assert.fail('unexpected reveal')
  assert.ok(g.cast(1))
  g.arena.hurtHero(g.arena.ownHero,30)
  g.reset()
  g.arena.hurtHero(g.arena.ownHero,22)
})

test('runes on spell protection do not grant damage immunity, armor or divine shield',()=>{
  const e=patch(61),fx=preset('barrier')
  e.recipe=applyActionDefaults(e.recipe,{shield:fx})
  const g=arena(e),a=g.arena,to=a.row(0)[0],events=[]
  a.onAbility=(effect,from,id)=>events.push([effect,from,id])
  assert.ok(g.cast(1,to))
  assert.deepEqual(events,[[fx,a.ownHero,to]])
  assert.deepEqual(g.states.get(to).enemyWardOwners,[a.ownHero])
  assert.equal(g.states.damage(to,2,a.shown[to]).hp,2)
  assert.ok(g.states.canFreeze(to))
})
