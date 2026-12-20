import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,validActionFx,variants} from '../src/domain/actionFx.ts'
import {presets,timing} from '../src/animation/presets.ts'
import {appearance} from '../src/workshop/appearance.ts'
import {primaryCue,extraStart} from '../src/animation/actionTiming.ts'
const layer=variant=>({...preset('strike'),variant})
test('each strike uses the original sandbox preset and contact',()=>{
 const style=appearance(()=>null)
 assert.deepEqual(Object.keys(variants.strike).sort(),Object.keys(presets).sort())
 for(const [key,p] of Object.entries(presets)){
  const fx=style.resolveStrike(layer(key))
  assert.deepEqual(style.strike(fx).params,p)
  assert.equal(primaryCue(fx),timing(p).contact)
  assert.ok(validActionFx(fx))
 }
})
test('profiles follow weight, layer overrides include zero, second contact is independent',()=>{
 const style=appearance(k=>k.endsWith('.heavy')?JSON.stringify({sparks:64,windup:240,material:'metal',mode:'arc'}):null)
 const base={...layer('heavy'),strike:{sparks:0,stop:0,material:'auto'},strikeVoice:'stone'}
 const fx=style.resolveStrike({...base,extra:{at:'impact',effect:layer('light')}})
 assert.equal(extraStart(fx),395)
 assert.equal(fx.extra.effect.ms,160)
 assert.equal(style.strike(fx,'shield').material,'shield')
 assert.equal(style.strike(fx).voice,'stone')
 assert.equal(style.strike(fx).params.sparks,0)
 assert.equal(style.strike(fx).params.stop,0)
 assert.equal(style.strike(layer('heavy')).params.sparks,64)
 assert.equal(style.strike(layer('heavy')).route.mode,'arc')
 assert.ok(validActionFx(JSON.parse(JSON.stringify(fx))))
})
test('invalid profiles and unrelated fields cannot override hit settings',()=>{
 for(const strike of [{sparks:65},{sparks:1.2},{mode:'constructor'},{material:'energy'},{shake:-1},{dash:0},{pitch:500},{recoil:.801},null,[]]){
  assert.ok(!validActionFx({...layer('medium'),strike}))
  assert.deepEqual(appearance(()=>JSON.stringify(strike)).strike(layer('medium')).params,presets.medium)
 }
 assert.ok(!validActionFx({...preset('fire'),strike:{sparks:0}}))
 assert.ok(!validActionFx({...layer('light'),sound:'off',strikeVoice:'metal'}))
})

import {battleCards} from '../src/workshop/fxDefaults.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/options.ts'
import {cards,prototypeFor} from '../src/editor/release.ts'
import {editedCard,readEdits} from '../src/domain/edits.ts'
import {materialFor,contactSound} from '../src/animation/material.ts'
test('a saved two-layer strike deals damage once, at the resolved contact',()=>{
 const edit=structuredClone(prototypeFor(cards[41]))
 const fx={...layer('light'),strike:{windup:40,dash:60},extra:{at:'impact',effect:layer('heavy')}}
 edit.recipe.effects[0].steps[0].fx=fx
 const id='VB-12345678'
 const card=editedCard(id,readEdits(JSON.stringify({version:2,cards:{[id]:edit}})))
 const g=new Match(battleCards([card,card]))
 g.layout(390,844,read(null,'phone'))
 g.hand.setMana(10)
 const a=g.arena,to=a.enemyHero,hp=a.shown[to]
 assert.ok(g.cast(1,to))
 assert.equal(a.tracks[0].pulse.fx.extra.effect.ms,300)
 assert.equal(card.recipe.effects[0].steps[0].fx.ms,230)
 g.advance(99)
 assert.equal(a.shown[to],hp)
 g.advance(1)
 assert.equal(a.shown[to],hp-6)
 g.advance(1200)
 assert.equal(a.shown[to],hp-6)
})
test('normal attacks retain arena multipliers and the target body',()=>{
 const g=new Match([])
 g.layout(1366,768,{...read(null),strikeWeight:2,strikeSparks:150,strikeShake:0})
 g.strikeProfile=key=>({...presets[key],dash:240,sparks:64})
 assert.ok(g.attack(1,g.arena.row(1)[4]))
 const {params,times}=g.strike.hit
 assert.equal(params.sparks,64)
 assert.equal(params.shake,0)
 assert.equal(times.contact,385)
})
test('material selects particles and sound independently, preserving shield and armor precedence',()=>{
 const style=appearance(()=>null)
 for(const material of ['flesh','stone','metal','shield']){
  const target=materialFor('02',material==='shield'?'energy':material)
  assert.equal(style.strike(layer('medium'),target).voice,material)
  assert.equal(style.strike({...layer('medium'),strikeVoice:'metal'},target).material,material)
  assert.equal(contactSound(target,{block:true}),'shield')
  assert.equal(contactSound(target,{armor:1}),undefined)
 }
})
