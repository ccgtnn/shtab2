import {reinforcementEdits} from '../src/release/reinforcements.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {upcoming} from '../src/domain/upcoming.ts'
import {tokenArt,newCreation,validCreation,tokenCard} from '../src/domain/effects/creation.ts'
import {readEdits,editedCard} from '../src/domain/edits.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {originals,localEdits} from '../src/release/library.ts'

test('summon art accepts every token, distinguishes both beasts and rejects non-creatures',()=>{
  for(const [art,,kind,name] of upcoming){
    const step=newCreation()
    step.token.art=art
    assert.equal(validCreation(step),kind==='minion'||kind==='token',name)
    if(kind!=='token')continue
    assert.equal(tokenCard(step.token).art,art)
    const recipe={version:2,keywords:[],effects:[{when:'play',steps:[step]}]}
    const cards={'VB-12345678':{template:'spark',recipe}}
    assert.deepEqual(readEdits(JSON.stringify({version:2,cards})),cards)
  }
  assert.notEqual(tokenArt['vb2-flawless-24'],tokenArt['vb2-flawless-26'])
  assert.ok(tokenArt['vb2-cult-23'])
})

test('no second release activation leaks into the existing 94 cards or local saves',()=>{
  assert.equal(discoveryCatalog({}).length,94+second.active.size+Object.keys(reinforcementEdits).length)
  assert.deepEqual(localEdits(originals),{})
  for(let i=1;i<=94;i++){
    const n=String(i).padStart(3,'0')
    assert.equal(editedCard('VB-B2000'+n,originals).art,'vb2-'+n)
  }
})

import {secondCatalog} from '../src/domain/release2.ts'
import {compileSecond,second} from '../src/release/second.ts'
import {releaseArt} from '../src/domain/gallery.ts'

test('stable slots cover exactly twenty main cards per faction',()=>{
  assert.equal(secondCatalog.length,100)
  assert.equal(new Set(secondCatalog.map(x=>x.id)).size,100)
  for(const [i,f] of ['sun','growth','mirage','cult','flawless'].entries()){
    for(let slot=1;slot<=20;slot++){
      const id='VB-B2000'+(100+i*20+slot)
      assert.equal(releaseArt(id),'vb2-'+f+'-'+String(slot).padStart(2,'0'))
      assert.equal(Object.hasOwn(originals,id),second.active.has(releaseArt(id)))
    }
  }
})

test('opt-in recipe survives save and load, rejects extra cards and invalid entries',()=>{
  const entry={art:'vb2-sun-09',rarity:'common',recipe:{version:3,auras:[],keywords:['divine'],effects:[]}}
  const {edits,active}=compileSecond([entry])
  const saved=readEdits(JSON.stringify({version:2,cards:edits}))
  const card=editedCard('VB-B2000109',saved)
  assert.equal(card.name,'Юный фанатик')
  assert.equal(card.art,entry.art)
  assert.equal(card.abilities.divine,true)
  assert.deepEqual([...active],[entry.art])
  assert.throws(()=>compileSecond([entry,entry]))
  assert.throws(()=>compileSecond([{...entry,rarity:'legendary'}]))
  assert.throws(()=>compileSecond([{...entry,art:'vb2-sun-02'}]))
  for(const [art] of upcoming.filter(row=>Number(row[0].slice(-2))>20))
    assert.throws(()=>compileSecond([{...entry,art}]),/Неизвестная/)
})
