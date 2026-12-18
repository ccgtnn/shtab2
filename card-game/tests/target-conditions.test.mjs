import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {creatureDraft} from '../src/domain/effects/upgrade.ts'
import {matches,branchHint} from '../src/domain/effects/filters.ts'
import {spellEligible} from '../src/arena/targets.ts'
import {cryTargets} from '../src/arena/battlecry.ts'
import {spellCommand} from '../src/arena/recipe.ts'

const id='VB-12345678'
const edit=n=>structuredClone(prototypeFor(cards[n-1]))
const load=e=>editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:e}})))
const step=e=>e.recipe.effects[0].steps[0]
const filter={side:'either',health:'any'}
function layout(g){
 const b=g.layout(390,844,read(null,'phone'))
 g.motion.place(g.hand.cards,b.hand,b.cards)
 return b
}
function summon(g){
 const b=layout(g),p=g.field.expanded()[0]
 assert.ok(g.aim(1,p,true,b)&&g.drop(p,b))
 layout(g)
 g.play.advance(5000)
 g.advance(1)
}

test('VB2-002 and VB2-043 resolve one branch before damage, including either hero',()=>{
 for(const n of [2,43])for(const active of [false,true])for(const ally of [true,false]){
  const card=load(edit(n)),g=new Match([card]),a=g.arena
  layout(g)
  const to=ally?a.ownHero:a.enemyHero
  g.states.grant(to,{armor:0})
  if(active){
   if(n===2)a.hurtHero(to,1)
   else g.states.freeze(to)
  }
  const before=a.shown[to]
  const expected=n===2?(active?3:1):(active?7:4)
  assert.equal(spellCommand(g,card.recipe,to).amount,expected)
  assert.ok(g.cast(1,to))
  g.advance(3000)
  assert.equal(before-a.shown[to],expected)
  assert.equal(g.hand.mana,6-card.cost)
 }
})

test('combined restriction and condition use live state and respect ward without payment',()=>{
 const e=edit(2),s=step(e)
 s.filter={side:'enemy',health:'any',frozen:true}
 const card=load(e),g=new Match([card]),a=g.arena
 layout(g)
 const to=a.row(1)[1]
 assert.ok(!g.cast(1,to))
 g.states.grant(to,{freeze:true,ward:true})
 assert.ok(!spellEligible(g,to,card.recipe))
 assert.ok(!g.cast(1,to))
 assert.equal(g.hand.mana,6)
 g.states.grant(to,{ward:false})
 assert.equal(spellCommand(g,card.recipe,to).amount,1)
 a.hurt(to,1)
 const before=a.shown[to]
 g.states.grant(a.row(0)[0],{spellPower:1})
 assert.ok(g.cast(1,to))
 g.advance(3000)
 assert.equal(a.shown[to],before-4)
})

test('mass and random effects filter before choosing, ignore ward and reject empty pools',()=>{
 for(const target of ['randomEnemyUnit','enemyUnits','allOthers']){
  const e=edit(41),s=step(e)
  s.target=target
  s.filter={...filter,frozen:true,limit:{stat:'health',op:'min',value:5}}
  const g=new Match([load(e)]),a=g.arena
  g.reset(2,1,2)
  layout(g)
  const [first,second]=a.row(1)
  g.states.freeze(first)
  assert.ok(!g.cast(1))
  assert.equal(g.hand.mana,6)
  g.states.grant(second,{ward:true,freeze:true})
  g.random=()=>0
  assert.ok(g.cast(1))
  g.advance(2500)
  assert.deepEqual([a.shown[first],a.shown[second]],[4,3])
 }
})

test('type, side, freeze, health and inclusive power must hold together',()=>{
 const f={side:'ally',health:'wounded',tribe:'beast',frozen:false,limit:{stat:'attack',op:'max',value:3}}
 const candidate={ally:true,hero:false,tribe:'beast',frozen:false,hp:2,max:3,power:3}
 assert.ok(matches(f,candidate))
 for(const change of [{tribe:'spore'},{ally:false},{hero:true},{hp:3},{frozen:true},{power:4}])
  assert.ok(!matches(f,{...candidate,...change}))
})

test('conditional cry checks power before its own aura, cancellation and empty target preserve rules',()=>{
 for(const none of [true,false]){
  const e=edit(71),r=creatureDraft(e.recipe)
  e.recipe=r
  r.auras.push({kind:'otherBeasts',target:'all',attack:4})
  const hit=amount=>({action:'damage',target:'chosenUnit',amount})
  r.effects[0].steps=[{action:'armor',target:'ownHero',amount:2},
    {if:'matches',target:'chosenUnit',filter:{...filter,side:'ally',...(none?{frozen:true}:{})},
     test:{...filter,limit:{stat:'attack',op:'max',value:3}},then:[hit(1)],else:[hit(2)]}]
  const card=load(e)
  const trial=new Match([card]),b=trial.arena,ally=b.row(0)[0]
  trial.states.grant(b.ownHero,{armor:0})
  summon(trial)
  if(!none){
   assert.ok(trial.cancelCry())
   assert.equal(trial.states.get(b.ownHero).armor,0)
   summon(trial)
   assert.ok(trial.chooseCry(ally))
   trial.advance(3000)
   assert.equal(b.shown[ally],3)
  }else assert.ok(!trial.choosing)
  assert.equal(trial.states.get(b.ownHero).armor,2)
 }
})

test('chosen healing and health boosts use the same eligibility as damage',()=>{
 const e=edit(62),buff=edit(46)
 for(const x of [e,buff])step(x).filter={side:'ally',health:'wounded'}
 const g=new Match([load(buff)]),a=g.arena
 layout(g)
 const to=a.row(0)[0]
 assert.deepEqual(cryTargets(g,load(e)),[])
 assert.ok(!g.cast(1,to))
 a.hurt(to,1)
 assert.deepEqual(cryTargets(g,load(e)),[to])
 assert.ok(g.cast(1,to))
 assert.equal(a.shown[to],6)
})

test('import refuses mismatched branch targets, invalid tests and unsupported effects',()=>{
 for(const test of [filter,{...filter,frozen:1},{...filter,tribe:'beast'},{...filter,extra:true}]){
  const e=edit(2)
  step(e).test=test
  assert.throws(()=>load(e))
 }
 for(const leaf of [{action:'damage',target:'chosenUnit',amount:3},{action:'draw',target:'deck',amount:1}]){
  const e=edit(2)
  step(e).then=[leaf]
  assert.throws(()=>load(e))
 }
 const e=edit(65)
 step(e).filter={...filter,frozen:true}
 assert.throws(()=>load(e))
})

test('branch hints distinguish incompatible, guaranteed and partial filters',()=>{
 const test={...filter,health:'wounded',limit:{stat:'attack',op:'max',value:3}}
 assert.match(branchHint({...filter,health:'full'},test),/Иначе/)
 assert.match(branchHint({...test,limit:{...test.limit,value:2}},test),/Да/)
 assert.equal(branchHint({...test,limit:{...test.limit,value:4}},test),'')
 assert.equal(branchHint({...test,limit:{...test.limit,op:'min'}},test),'')
 assert.match(branchHint({...test,limit:{...test.limit,op:'min',value:4}},test),/Иначе/)
})
