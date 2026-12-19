import test from 'node:test'
import assert from 'node:assert/strict'
import {chipPose} from '../src/animation/chip.ts'
import {impact} from '../src/animation/summon.ts'
import {cues,summonPlan} from '../src/animation/cardSummon.ts'
import {PlayTrack,playPose} from '../src/animation/playFx.ts'
import {validPlayFx} from '../src/domain/playFx.ts'
import {cropBox,fitted,zoomAtCenter} from '../src/domain/crop.ts'

test('Scaling stays centred in fitted art and preserves a dragged focus',()=>{
  for(const [w,h] of [[512,512],[600,804],[800,400],[400,1000]]){
    const base=cropBox(w,h)
    for(const zoom of [100,165,250,360]){
      const rect=cropBox(w,h,zoomAtCenter(w,h,fitted,zoom))
      assert.ok(Math.abs(rect.x+rect.w/2-150)<1e-6)
      assert.ok(Math.abs(rect.y+rect.h/2-10-base.h/2)<1e-6)
    }
  }
  const start={...fitted,zoom:200,panX:42,panY:-52}
  const old=cropBox(512,512,start)
  const next=cropBox(512,512,zoomAtCenter(512,512,start,320))
  for(const k of ['x','y'])assert.ok(Math.abs((150-old[k])/old.w-(150-next[k])/next.w)<.002)
})
test('The chip lands on the impact cue, rebounds twice and settles flat',()=>{
  const plan=summonPlan({visual:'G'}),hit=impact.G*plan.duration
  assert.deepEqual(cues(plan,0,hit-1),['G'])
  assert.deepEqual(cues(plan,hit-1,hit),['impact'])
  assert.deepEqual(cues(plan,hit,plan.duration),[])
  assert.equal(chipPose(impact.G).height,0)
  assert.ok(chipPose(.77).height>chipPose(.95).height&&chipPose(.95).height>0)
  assert.equal(chipPose(1).height,0)
  assert.ok(Math.abs(chipPose(1).tilt)<1e-9)
})
test('A directed chip uses the selected target and emits one knock at contact',()=>{
  const step={motion:'drop',tint:'sun',sound:'knock',from:'unit',to:'target',ms:600}
  assert.ok(validPlayFx([step]))
  assert.ok(!validPlayFx([{...step,to:'constructor'}]))
  const hero={x:20,y:70,r:12},unit={x:30,y:50,r:9},target={x:41,y:28,r:8}
  assert.deepEqual(playPose(step,0,{hero,unit,target}),unit)
  assert.deepEqual(playPose(step,impact.G,{hero,unit,target}),target)
  assert.deepEqual(playPose(step,1,{hero}),hero)
  const track=new PlayTrack([step]),log=[],tick=dt=>track.advance(dt,x=>log.push(x))
  tick(383)
  assert.deepEqual(log,[])
  tick(1);tick(0);tick(217)
  assert.deepEqual(log,['knock'])
})

test('The falling portrait reaches the exact board size without undershooting',()=>{
  for(let frame=0;frame<=100;frame++){
    const p=chipPose(frame/100)
    assert.ok(p.scale>=1&&p.scale*Math.cos(p.tilt)>=1-1e-8)
  }
  for(const t of [impact.G,1]){
    const p=chipPose(t)
    assert.equal(p.scale,1)
    assert.ok(!p.height&&!p.tilt&&!p.spin)
  }
})
test('A first drop to the unit uses the arrival slot and respects explicit summon settings',async()=>{
  const {entrancePlan}=await import('../src/animation/cardSummon.ts')
  const card={kind:'creature',profile:{playFx:[{motion:'drop',to:'unit',ms:600}]}}
  assert.equal(entrancePlan(card).variant,'G')
  assert.equal(entrancePlan(card).duration,600)
  card.profile.playFx[0].to='enemy'
  assert.equal(entrancePlan(card).variant,'A')
  card.profile.summon={visual:'C'}
  card.profile.playFx[0].to='unit'
  assert.equal(entrancePlan(card).variant,'C')
})
