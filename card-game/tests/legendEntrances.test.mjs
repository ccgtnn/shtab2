import test from 'node:test'
import assert from 'node:assert/strict'
import {originals} from '../src/release/library.ts'
import {editedCard} from '../src/domain/edits.ts'
import {impact} from '../src/animation/summon.ts'
import {legendFrame} from '../src/animation/legendEntrance.ts'
import {riftFrame} from '../src/animation/malzar.ts'
import {solarFrame} from '../src/animation/solarius.ts'

const cards=Object.keys(originals).map(id=>editedCard(id,originals))
test('exactly one custom entrance per released legendary creature',()=>{
  const seen=new Set()
  for(const c of cards){
    const frames=[solarFrame,riftFrame,legendFrame].map(f=>f(c,.4)).filter(Boolean)
    const wanted=c.kind==='creature'&&originals[c.cardId].rarity==='legendary'
    assert.equal(frames.length,Number(wanted),c.name)
    if(wanted)seen.add(frames[0].effect??c.cardId)
  }
  assert.equal(seen.size,20)
})
test('entrances respect overrides, seek and release at the default impact',()=>{
  for(const card of cards){
    const frame=t=>legendFrame(card,t)
    if(!frame(.5))continue
    const peak=frame(.5)
    assert.equal(frame(impact.A).flash,1)
    assert.equal(frame(impact.A).lift,0)
    assert.equal(frame(0),undefined)
    assert.equal(frame(1),undefined)
    assert.deepEqual(frame(.5),peak)
    const sample=visual=>legendFrame({...card,profile:{summon:{visual,sound:'off'}}},.5)
    for(const v of ['off','A','B','C','D','E','F','M'])assert.equal(sample(v),undefined)
    assert.deepEqual(sample(undefined),peak)
    assert.equal(legendFrame({...card,cardId:'clone'},.5),undefined)
  }
})
