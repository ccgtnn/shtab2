import test from 'node:test'
import assert from 'node:assert/strict'
import {duplicate,editedCard,readEdits} from '../src/domain/edits.ts'
import {exitPose,exitDuration,exitMs} from '../src/animation/cardExit.ts'
import {variants,impact} from '../src/animation/summon.ts'
import {HandMotion} from '../src/animation/hand.ts'
import {cardExits} from '../src/arena/cardExits.ts'

test('Card exit is saved independently of the unit entrance and field effects',()=>{
  const load=(id,edit)=>readEdits(JSON.stringify({version:2,cards:{[id]:edit}}))
  const edits=load('eyra',{cardExit:'embers',summon:{visual:'G',sound:'off'}})
  assert.equal(editedCard('eyra',edits).profile.cardExit,'embers')
  assert.deepEqual(duplicate('eyra',edits).summon,{visual:'G',sound:'off'})
  assert.equal(duplicate('eyra',edits).cardExit,'embers')
  assert.equal(editedCard('fireball',load('fireball',{cardExit:'fold'})).profile.cardExit,'fold')
  for(const value of ['constructor','auto',[],false])assert.throws(()=>load('eyra',{cardExit:value}))
  assert.throws(()=>load('riftCub',{cardExit:'fade'}))
})

test('Every transition begins at the released rectangle and ends before the landing cue',()=>{
  const from={x:85,y:640,width:92,height:120,angle:.12},to={x:135,y:390}
  for(const mode of ['fold','embers','fade']){
    const start=exitPose(mode,from,to,0)
    for(const k of Object.keys(from))assert.equal(start[k],from[k])
    assert.equal(start.alpha,1)
    assert.equal(exitPose(mode,from,to,1).alpha,0)
    assert.equal(exitPose(mode,from,to,1).x,to.x)
    for(const variant of variants)assert.ok(exitDuration(variant,620)<impact[variant]*620)
  }
  assert.equal(exitPose('off',from,to,0).alpha,0)
})

test('Cancellation emits no exit, committed cards leave once, secrets never read a face',()=>{
  const motion=new HandMotion(),reads=[]
  const exits=cardExits({motion},{handSurface(item){reads.push(item.id);return {source:{mini:{}}}}},[])
  const pose={x:80,y:620,width:90,height:122,alpha:1}
  const add=(id,card)=>motion.views.set(id,{card:{id,card},pose,to:pose})
  add(1,{kind:'weapon'})
  motion.returnToSlot(1)
  assert.equal(exits.active,false)
  motion.consume(1);motion.consume(1)
  assert.equal(exits.active,true)
  assert.equal(exits.paint({},exitMs),false)
  add(2,{kind:'spell',recipe:{effects:[{steps:[{action:'secret'}]}]}})
  motion.consume(2)
  assert.equal(exits.active,true)
  exits.clear()
  add(3,{kind:'creature'})
  add(4,{kind:'spell',profile:{cardExit:'off'}})
  motion.consume(3);motion.consume(4)
  assert.equal(exits.active,false)
  assert.deepEqual(reads,[1])
})
