import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {artIds,artPath,illustrations} from '../src/domain/gallery.ts'
import {readEdits,editedCard,duplicate,availableArt} from '../src/domain/edits.ts'
import {cropBox,fittedZoom} from '../src/domain/crop.ts'
const read=cards=>readEdits(JSON.stringify({version:1,cards}))
test('238 unique WebP illustrations include legacy IDs without aliases',()=>{
  assert.equal(artIds.size,238)
  const hashes=new Set()
  for(const [id,,,name] of illustrations){
    const file=readFileSync('public/art/'+artPath(id))
    assert.equal(file.toString('ascii',8,12),'WEBP')
    assert.ok(name)
    hashes.add(createHash('sha256').update(file).digest('hex'))
  }
  assert.equal(hashes.size,238)
  assert.equal(artPath('06'),'06.webp')
})
test('spells and creatures share the same exclusive art pool without changing their abilities',()=>{
  const e=read({bolt:{art:'mage-15',crop:{zoom:130,panX:47,panY:-50}}})
  assert.equal(editedCard('bolt',e).spell,'bolt')
  assert.equal(editedCard('bolt',e).profile.crop.panX,47)
  assert.ok(!availableArt(e,'eyra').includes('mage-15'))
  assert.throws(()=>read({...e,eyra:{art:'mage-15'}}))
  assert.equal(duplicate('bolt',e).crop,undefined)
  assert.throws(()=>read({bolt:{portrait:{zoom:120,panX:0,panY:0}}}))
})
test('two independent crops are validated and reach nested tokens',()=>{
 const crop={zoom:110,panX:10,panY:35},portrait={zoom:180,panX:-80,panY:-100}
 const e=read({riftCub:{art:'hunter-16',crop,portrait}})
 const c=editedCard('riftPredator',e).abilities.rattle.card
 assert.deepEqual(c.profile.portrait,portrait)
 assert.deepEqual(c.profile.crop,crop)
 for(const bad of [{...crop,zoom:99},{...crop,panX:101},{...crop,attack:3},{},null])
   assert.throws(()=>read({eyra:{crop:bad}}))
})
test('legacy crops keep their original scale and offsets',()=>{
 for(const [aw,ah] of [[600,804],[800,400],[400,1000]])for(const zoom of [100,175,220])
 for(const panX of [-100,100])for(const panY of [-100,100]){
  const {x,y,w,h}=cropBox(aw,ah,{zoom,panX,panY})
  assert.ok(x<=1e-8&&y<=1e-8&&w+x>=299.999&&h+y>=455.999)
 }
 const {x,y,w,h}=cropBox(600,804,{zoom:100,panX:0,panY:0})
 assert.equal(x,(300-w)/2)
 assert.equal(y,(456-h)*.35)
})

import {suggestions} from '../src/domain/gallery.ts'
import {definitions} from '../src/domain/catalog.ts'
test('recommended portraits are distinct and do not reserve art',()=>{
  const entries=Object.entries(suggestions)
  assert.equal(new Set(Object.values(suggestions)).size,entries.length)
  for(const [id,art] of entries){
    assert.ok(definitions[id])
    assert.ok(availableArt({},id).includes(art))
  }
})

import {library,localEdits} from '../src/release/library.ts'
import {owners} from '../src/domain/edits.ts'
test('release pictures follow stable IDs and respect local overrides',()=>{
  const edits=library({})
  assert.deepEqual(localEdits(edits),{})
  const used=owners(edits)
  for(const [art,,,name] of illustrations.filter(([id])=>/^vb2-[0-9]{3}$/.test(id))){
    const id='VB-B2000'+art.slice(-3)
    assert.equal(used.get(art),id)
    assert.equal(editedCard(id,edits).name,name)
    assert.equal(editedCard(id,edits).art,art)
    for(const size of ['tokens','large'])assert.equal(readFileSync('public/art/'+artPath(art,size)).toString('ascii',8,12),'WEBP')
  }
  const id='VB-B2000042'
  const saved=library({[id]:{...edits[id],name:'Новая сфера'}})
  assert.equal(editedCard(id,saved).art,'vb2-042')
  saved[id].art='06'
  assert.equal(editedCard(id,saved).art,'06')
  assert.ok(availableArt(saved,'eyra').includes('vb2-042'))
})

test('factory creates the bucket robot separately from its own illustration',()=>{
  const factory=editedCard('VB-B2000088',library({}))
  assert.equal(factory.art,'vb2-088')
  const robot=factory.recipe.effects[0].steps[0].token
  assert.deepEqual([robot.art,robot.attack,robot.health],['vb2-robot',2,2])
  assert.ok(artIds.has(robot.art))
})

test('medbot token art stays separate from collectible cards',()=>{
  assert.ok(artIds.has('vb2-medbot'))
  assert.equal(editedCard('VB-B2000068',library({})).art,'vb2-068')
  assert.ok(!owners(library({})).has('vb2-medbot'))
})

test('a square illustration fits inside the upper frame without losing either side',()=>{
 assert.deepEqual(cropBox(512,512),{x:10,y:10,w:280,h:280})
 for(const [aw,ah] of [[512,512],[600,804],[800,400],[400,1000]]){
  const {x,y,w,h}=cropBox(aw,ah)
  assert.ok(x>=9.999&&y>=10&&x+w<=290.001&&y+h<=446.001)
  assert.ok(Math.abs(w/h-aw/ah)<1e-8)
 }
})
test('zoom and pan keep the visible square covered at every extreme',()=>{
 for(const zoom of [100,101,163,220,360])for(const panX of [-100,0,100])for(const panY of [-100,0,100]){
  const {x,y,w,h}=cropBox(512,512,{zoom,panX,panY,fit:true})
  assert.ok(x<=10.001&&y<=10.001&&x+w>=289.999&&y+h>=289.999)
  assert.equal(w,h)
 }
})
test('new framing round trips separately from field portraits and old manual crops',()=>{
 const crop={fit:true,zoom:360,panX:15,panY:-17}
 assert.deepEqual(editedCard('eyra',read({eyra:{crop}})).profile.crop,crop)
 for(const bad of [{...crop,zoom:361},{...crop,fit:false},{...crop,extra:1}])
  assert.throws(()=>read({eyra:{crop:bad}}))
 assert.throws(()=>read({eyra:{portrait:{...crop,zoom:100}}}))
 const old={zoom:100,panX:0,panY:0}
 assert.equal(fittedZoom(512,512,old),163)
 assert.deepEqual(cropBox(512,512,old),{x:-78,y:0,w:456,h:456})
})

import {upcoming} from '../src/domain/upcoming.ts'
import {paths} from '../src/domain/factions.ts'
test('sun and growth have complete preview sets and three art sizes',()=>{
  for(const faction of ['sun','growth']){
    const rows=upcoming.filter(r=>r[1]===faction)
    assert.equal(rows.length,23)
    for(const kind of ['hero','power','token'])assert.equal(rows.filter(r=>r[2]===kind).length,1)
    for(const [id,,,name,,,,,path] of rows){
      assert.ok(paths(faction)[path])
      assert.equal(illustrations.find(i=>i[0]===id)?.[3],name)
      for(const size of ['tokens','cards','large']){
        const file=readFileSync('public/art/'+artPath(id,size))
        assert.equal(file.toString('ascii',8,12),'WEBP')
      }
    }
  }
})

import {discoveryCatalog} from '../src/release/cardPool.ts'
test('preview artwork stays outside the playable release and is available for manual assignment',()=>{
  const pool=discoveryCatalog({})
  const ids=new Set(upcoming.map(([id])=>id))
  assert.equal(pool.length,94)
  assert.ok(pool.every(card=>!ids.has(card.art)))
  const free=new Set(availableArt({},'eyra'))
  for(const id of ids)assert.ok(free.has(id),id)
})
