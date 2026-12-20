import test from 'node:test'
import assert from 'node:assert/strict'
import {heroChanges} from '../src/animation/heroChanges.ts'
import {appearance} from '../src/workshop/appearance.ts'
const profile={changeKind:'A',changeDuration:1000,changeSpeed:25}
for(const kind of ['A','B','C','D'])test('hero replacement '+kind+' changes only the intended seat at midpoint',()=>{
 const fx=heroChanges(),session={}
 fx.sync(session)
 assert.ok(fx.replace(0,'old','new',2,profile,kind))
 assert.equal(fx.sample(0,2.499).face,'old')
 assert.equal(fx.sample(0,2.5).face,'new')
 assert.equal(fx.sample(0,2.5).frame.kind,kind)
 assert.equal(fx.sample(1,2.5),undefined)
 fx.sync(session)
 assert.equal(fx.sample(0,2.5).frame.t,.5)
 assert.equal(fx.sample(0,5).frame,undefined)
 assert.equal(fx.sample(0,8).face,'new')
 assert.equal(fx.replace(0,'old','new',9,profile),false)
})
test('two portraits run independently, a new session drops both and pending changes',()=>{
 const fx=heroChanges()
 fx.sync({})
 fx.replace(1,'a','b',0,profile)
 fx.replace(0,'c','d',.4,profile,'D')
 assert.equal(fx.sample(1,.6).face,'b')
 assert.equal(fx.sample(0,.6).face,'c')
 assert.equal(fx.replace(0,'c','e',.6,profile),false)
 fx.sync({})
 assert.equal(fx.sample(0,10),undefined)
 assert.equal(fx.sample(1,10),undefined)
})
test('hero change settings follow device with phone fallback and preserve explicit zero',()=>{
 const profile=appearance(key=>key.includes('heroes.phone')?'{"changeKind":"D","particles":0,"shake":0}':
  key.includes('heroes.desktop')?'{"changeKind":"B","changeDuration":650,"dimming":0}':null)
 assert.equal(profile.heroChange(true).particles,0)
 assert.equal(profile.heroChange(false).changeKind,'B')
 assert.equal(profile.heroChange(false).dimming,0)
 assert.equal(profile.heroChange(true).shake,0)
 assert.equal(appearance(key=>key.includes('heroes.phone')?'{"changeKind":"C"}':null).heroChange(false).changeKind,'C')
})

import {heroLayers} from '../src/arena/heroLayers.ts'
test('idle layers never retain animation buffers and do not repaint each frame',()=>{
 let built=0
 const layers=heroLayers(()=>++built),player={}
 const old={face:'serafina',hp:30,armor:4,secrets:2,freeze:true}
 const next={...old,face:'irga'}
 for(const [face,changing,count] of [[old,false,1],[old,true,2],[next,true,3],[next,false,4]]){
  for(let i=0;i<30;i++)assert.equal(layers(player,0,{...face,changing}),count)
 }
})
