import {supported} from '../src/domain/effects/runtime.ts'
import {validRecipe} from '../src/domain/effects/validate.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {execFileSync} from 'node:child_process'
import cards from '../content/release1/cards.json' with {type:'json'}
import blocks from '../content/release1/blocks.json' with {type:'json'}
import recipes from '../content/release1/recipes.json' with {type:'json'}
import {editableRecipe,editorRules} from '../src/domain/effects/legacy.ts'
import {plan} from '../src/domain/effects/plan.ts'
import {baseCard,editedCard,readEdits} from '../src/domain/edits.ts'
import {toRules} from '../src/domain/abilityBuilder.ts'

test('release 1 · 94 unique IDs, known dependencies and reproducible forecast',()=>{
  const ids=new Set(cards.map(c=>c.id))
  assert.equal(cards.length,94)
  for(const [i,c] of cards.entries()){
    assert.equal(c.id,'VB2-'+String(i+1).padStart(3,'0'))
    assert.ok(c.name&&c.text&&c.faction&&c.type)
    assert.equal(new Set(c.needs).size,c.needs.length)
    for(const k of c.needs)assert.ok(Object.hasOwn(blocks,k),k)
  }
  for(const id in recipes)assert.ok(ids.has(id))
  const report=execFileSync(process.execPath,['scripts/coverage.mjs','discover','foreign','generate','branch','--all'],{encoding:'utf8'})
  assert.match(report,/→ 83 \(\+0\)/)
  assert.equal(report.match(/^VB2-/gm).length,94)
})

test('release 1 · nine mechanical prototypes round-trip via the real v1 importer',()=>{
  const batch={}
  for(const c of cards.filter(c=>!c.needs.length&&c.type==='Существо'&&[62,65,67,69,76,77,80,85,87].includes(Number(c.id.slice(-3))))){
    const id='VB-00000'+c.id.slice(-3)
    const [attack,health]=c.stats.split('/').map(Number)
    batch[id]={template:'blank',name:c.name,attack,health,cost:c.cost}
    batch[id].rules=editorRules(baseCard(id,batch),recipes[c.id])
  }
  const edits=readEdits(JSON.stringify({version:1,cards:batch}))
  assert.equal(Object.keys(edits).length,9)
  for(const [id,patch] of Object.entries(batch)){
    const c=editedCard(id,edits)
    assert.deepEqual(toRules(c),patch.rules)
    assert.deepEqual([c.name,c.attack,c.health,c.cost],[patch.name,patch.attack,patch.health,patch.cost])
  }
  assert.deepEqual(editedCard('VB-00000065',edits).abilities.rattle,{kind:'random',damage:1})
  assert.equal(editedCard('VB-00000062',edits).battlecry.amount,2)
  assert.equal(editedCard('VB-00000077',edits).battlecry.amount,3)
  assert.equal(editedCard('VB-00000080',edits).abilities.taunt,true)
})
test('preview · frost checks prior state, healing caps at 12, armor requires self damage',()=>{
  const frost=recipes['VB2-021'],mira=recipes['VB2-092'],veteran=recipes['VB2-011']
  assert.throws(()=>plan(frost,'play',{enemyUnits:1}))
  assert.deepEqual(plan(frost,'play',{enemyUnits:1,chosenFrozen:false}),[{action:'freeze',target:'chosenUnit'}])
  assert.deepEqual(plan(frost,'play',{enemyUnits:1,chosenFrozen:true}),[{action:'damage',target:'chosenUnit',amount:4}])
  for(const [n,x] of [[0,0],[1,3],[3,9],[4,12],[7,12]])assert.equal(plan(mira,'enter',{enemyUnits:n})[0]?.amount??0,x)
  assert.deepEqual(plan(veteran,'enter',{enemyUnits:1}),[])
  assert.deepEqual(plan(veteran,'selfDamaged',{enemyUnits:1}),[{action:'armor',target:'ownHero',amount:2}])
  for(const r of [frost,mira,veteran])assert.throws(()=>editorRules({kind:'creature'},r))
})
test('recipe format rejects unknown operations, parameters and malformed alternatives',()=>{
  for(const r of Object.values(recipes))assert.ok(validRecipe(r))
  const base=recipes['VB2-021']
  for(const step of [{action:'script'},{action:'damage',target:'ownHero',amount:4},
    {action:'freeze',target:'chosenUnit',extra:true},{if:'chosenFrozen',then:[],else:[]},
    {action:'armor',target:'ownHero',amount:-1}]){
    assert.equal(validRecipe({...base,effects:[{when:'play',steps:[step]}]}),false)
  }
})

test('v2 · all release creatures use the same vocabulary, including those without actions',()=>{
 for(const c of cards.filter(c=>!c.needs.length&&c.type==='Существо'))
  assert.ok(supported({kind:'creature'},recipes[c.id]),c.id)
 const empty={version:2,keywords:[],effects:[]}
 for(const keywords of [['divine','taunt','lifesteal'],['rush','windfury','rebirth']])
  assert.ok(supported({kind:'creature'},{...empty,keywords}))
 for(const keywords of [['rush','charge'],['taunt','taunt'],['foo'],['__proto__']])
  assert.equal(validRecipe({...empty,keywords}),false)
 assert.equal(supported({kind:'spell',spell:'spark'},empty),false)
})
test('legacy controls stay available for unsupported combinations',()=>{
 for(const r of [{},{aura:'beastCharge'},{tribe:'void'},{armor:3},{taunt:true,divine:true},{cry:'heal',cryValue:3,rattle:'random',rattleValue:1}])
  assert.deepEqual(editorRules({kind:'creature'},editableRecipe(r)),r)
 for(const r of [{cry:'freeze'},{rattle:'summon'}])
  assert.equal(editableRecipe(r),undefined)
})

test('passive settings · strict validation, no spell or trigger injection',()=>{
 const r=recipes['VB2-079']
 for(const passive of [{},{aura:'tax'},{aura:'tax',auraValue:0},{aura:'tax',auraValue:2,cry:'freeze'},
   {aura:'void',auraValue:1},{tribe:'unknown'},{armor:100},{spellPower:-1},{ward:true}]){
  assert.equal(validRecipe({...r,passive}),false)
 }
 assert.ok(validRecipe({...r,passive:{tribe:'beast',aura:'otherBeasts',auraValue:2,armor:1,spellPower:1}}))
 assert.equal(supported({kind:'spell',spell:'spark'},{...recipes['VB2-041'],passive:r.passive}),false)
})
