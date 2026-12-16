import test from 'node:test'
import assert from 'node:assert/strict'
import {comparison,selection} from '../src/creatures/comparisons.ts'
import {defaults,loadProfile} from '../src/creatures/settings.ts'
import {arrowLayer,flight,sleepPose,turnLayer} from '../src/scene/creature/turn.ts'
import {editor} from '../src/creatures/editor.ts'

test('turn samples change only the selected state and preserve the aura',()=>{
  const s=defaults()
  for(const wide of [false,true]){
    const rows=comparison('turn',s,wide)
    assert.deepEqual(rows.map(row=>row.s.state),['normal','tired','spent','ready','chosen','target'])
    for(const row of rows){
      assert.deepEqual(selection('turn',row.s),{state:row.s.state})
      assert.deepEqual(row.s,{...s,state:row.s.state})
    }
  }
})
test('turn states stay local to one creature, including after a reload',()=>{
  const data=loadProfile(null)
  const e=editor(data,'desktop')
  e.select(0);e.write({state:'spent',turnSpeed:0})
  e.select(1);e.write({state:'tired'})
  const saved=editor(loadProfile(JSON.stringify(data)),'desktop')
  saved.select(0);assert.equal(saved.current.state,'spent');assert.equal(saved.current.turnSpeed,0)
  saved.select(1);assert.equal(saved.current.state,'tired')
  saved.select(2);assert.equal(saved.current.state,'ready')
  assert.equal(loadProfile('{"settings":{"state":"ready"}}').settings.state,'ready')
})
test('idle and frozen illustrations do not keep the frame clock running',()=>{
  const cache={get:()=>()=>{}}
  const c={save(){},restore(){},scale(){},rotate(){},translate(){},globalAlpha:1}
  assert.equal(turnLayer({...defaults(),state:'normal'},cache,1),undefined)
  for(const state of ['ready','chosen','target','spent','tired','harmful','beneficial']){
    for(const turnSpeed of [0,100]){
      const paint=arrowLayer({...defaults(),state,turnSpeed},cache,1)??turnLayer({...defaults(),state,turnSpeed},cache,1)
      assert.equal(paint(c,1,1),turnSpeed>0&&state!=='chosen')
    }
  }
})
test('sleep repeats every 1500ms with 500ms between letters and a quarter-cycle opacity peak',()=>{
  assert.ok(sleepPose(0,0).alpha<.001)
  assert.ok(sleepPose(.375,0).alpha>.999)
  assert.deepEqual(sleepPose(.375,0),sleepPose(.875,1))
  assert.deepEqual(sleepPose(.375,0),sleepPose(1.375,2))
  assert.deepEqual(sleepPose(.375,0),sleepPose(1.875,0))
  assert.ok(sleepPose(1,0).size>sleepPose(.375,0).size)
  assert.ok(sleepPose(1,0).rise>sleepPose(.375,0).rise)
})
test('flight paths stay bounded at full swing and zero restores vertical motion',()=>{
  for(const path of ['A','B','C'])for(let frame=0;frame<600;frame++)for(let i=0;i<3;i++){
    const t=frame/60
    const {rise}=sleepPose(t,i)
    const p=flight(path,t,i,rise,150)
    assert.ok(Math.abs(p.x)<90&&Math.abs(p.angle)<.52&&p.depth>=.76&&p.depth<=1.24)
    const flat=flight(path,t,i,rise,0)
    assert.ok(flat.x===0&&flat.angle===0&&flat.depth===1)
  }
})
test('flight comparisons preserve spent, and restore saved settings independently',()=>{
  const s={...defaults(),state:'spent',sleepSwing:127}
  const rows=comparison('sleep',s,true)
  assert.deepEqual(rows.map(r=>selection('sleep',r.s)),['A','B','C'].map(sleepPath=>({state:'spent',sleepPath})))
  assert.equal(loadProfile(JSON.stringify({settings:s})).settings.sleepSwing,127)
  assert.equal(comparison('sleep',defaults(),false)[0].s.state,'tired')
})
test('spell targeting follows effect type on either side and keeps the attack palette',()=>{
  for(const side of ['ally','enemy']){
    const base={...defaults(),side}
    const rows=comparison('targets',base,false)
    assert.deepEqual(rows.map(row=>selection('targets',row.s)),['target','harmful','beneficial'].map(state=>({state})))
    const colors=[]
    const cache={get(key){if(key[0]==='turnArrow')colors.push(key[1]);return ()=>{}}}
    for(const {s} of rows){
      arrowLayer(s,cache,1)
      assert.deepEqual(loadProfile(JSON.stringify({settings:s})).settings,s)
    }
    assert.deepEqual(colors,['#ffbf32','#ff3245','#35ff83'])
  }
})
test('ready has one moving yellow arrow below the portrait and no rim',()=>{
  const s={...defaults(),state:'ready',readyY:0,turnSpeed:100}
  const keys=[],poses=[]
  const cache={get(key){keys.push(key);return ()=>poses.push([c.x,c.y,c.angle])}}
  const c={save(){},restore(){},scale(){},rotate(a){this.angle=a},translate(x,y){this.x=x;this.y=y},globalAlpha:1}
  assert.equal(turnLayer(s,cache,1),undefined)
  const arrows=arrowLayer(s,cache,1)
  for(const t of [0,1])arrows(c,t,0)
  assert.deepEqual(keys,[['turnArrow','#ffdf28']])
  assert.equal(poses.length,2)
  assert.ok(poses.every(([x,y,a])=>x===0&&y>120&&y<141&&a===Math.PI/2))
  assert.notEqual(poses[0][1],poses[1][1])
})
test('ready offset follows the device profile and persists per creature without moving spell arrows',()=>{
  const data=loadProfile(null)
  const e=editor(data,'desktop')
  e.select(1);e.write({state:'ready',readyY:44})
  const saved=loadProfile(JSON.stringify(data))
  assert.equal(saved.edits[1].readyY,44)
  assert.equal(saved.settings.readyY,42)
  assert.equal(defaults('phone').readyY,0)
  assert.equal(loadProfile('{"settings":{"readyY":0}}').settings.readyY,0)
  assert.equal(loadProfile('{"settings":{"readyY":70}}').settings.readyY,60)
  for(const state of ['ready','beneficial']){
    const shifts=[]
    const c={save(){},restore(){},scale(){},rotate(){},translate(x,y){shifts.push(y)},globalAlpha:1}
    for(const readyY of [0,44])arrowLayer({...defaults(),state,readyY,turnSpeed:0},{get:()=>()=>{}},1)(c,0,0)
    assert.equal(shifts.at(-1)-shifts[0],state==='ready'?44:0)
  }
})
