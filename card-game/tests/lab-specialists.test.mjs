import {tracks,trainingSeed} from '../src/lab/training.ts'
import {latest} from '../src/ai/archive.ts'
import {challenges} from '../src/lab/challenges.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,features,validate,predict,adjustment,schema,hidden} from '../src/ai/model.ts'
import {observe} from '../src/ai/simulator.ts'
import {profiles,scheduled,trainingSamples} from '../src/lab/schedule.ts'
import {recording,restore} from '../src/lab/positions.ts'
import {train} from '../src/lab/train.ts'
import {game} from '../src/lab/series.ts'

test('all profiles have separate inputs and weights survive export without crossing decks',async()=>{
  assert.equal(profiles.length,16)
  const view=observe(restore(recording(78,'ice','flame')))
  const inputs=profiles.map(p=>features(view,p.id))
  assert.equal(new Set(inputs.map(x=>x.join(','))).size,16)
  for(const [i,{id}] of profiles.entries()){
    const base=initial(id)
    const m=await train(base,[{x:inputs[i],y:1}])
    assert.equal(m.path,id)
    assert.equal(base.generation,0)
    assert.deepEqual(validate(JSON.parse(JSON.stringify(m))),m)
    assert.ok(adjustment(m,id)(view)>0)
    assert.equal(adjustment(m,profiles[(i+1)%16].id),undefined)
  }
  assert.throws(()=>validate({...initial(),path:'unknown'}))
})
test('legacy predictions are unchanged after extending the six-path schema',()=>{
  const m=initial()
  const old={...m,rules:'VB-0.11.0',schema:schema.slice(0,-10),w:m.w.slice(0,-10*hidden),v:m.v.map(()=>.1)}
  const copy=validate(old)
  for(const path of ['ice','swarm','custom-1']){
    const x=features(observe(restore(recording(10,'ice','swarm'))),path)
    assert.equal(predict(copy,x),predict(old,x.slice(0,-10)))
  }
  assert.throws(()=>validate({...old,path:'ice'}))
})
test('specialists keep their deck on both seats and rotate through every other opponent',()=>{
  for(let i=0;i<16;i++){
    const seen=new Set()
    for(let n=0;n<30;n+=2){
      const a=scheduled(n,45,i,-1,true),b=scheduled(n+1,45,i,-1,true)
      assert.equal(a.first,i)
      assert.deepEqual(b,{seat:1,first:a.second,second:i,seed:a.seed})
      assert.notEqual(a.second,i)
      seen.add(a.second)
    }
    assert.equal(seen.size,15)
  }
})
test('the specialist trains only on its own decisions in either seat',()=>{
  for(let i=0;i<2;i++){
    const pair=scheduled(i,191,15,9,true)
    const it=game(pair,[initial('trophies'),null],4)
    let step=it.next()
    while(!step.done)step=it.next()
    const {samples,record}=step.value
    const own=trainingSamples(samples,pair.seat)
    assert.ok(own.length&&own.length<samples.length)
    assert.ok(own.every(s=>s.seat===pair.seat))
    assert.equal(record.decks[pair.seat],'trophies')
    assert.equal(trainingSamples(samples),samples)
  }
})

test('batch keeps separate histories, picks the highest generation and skips exam deals',()=>{
  const entries=['ice','ice','flame','ice'].map((path,i)=>({id:String(i),model:{...initial(path),generation:[3,1,5,2][i]}}))
  const parents=profiles.map(p=>latest(entries,p.id))
  const batch=tracks(-1,parents,true)
  assert.equal(batch.length,16)
  assert.equal(batch[2].parent,entries[0])
  assert.equal(batch[3].parent,entries[2])
  assert.equal(batch[10].parent,undefined)
  assert.equal(new Set(batch.map(t=>t.memory)).size,16)
  assert.throws(()=>tracks(2,parents,true,entries[2]))
  assert.throws(()=>tracks(-1,parents,false,entries[2]))
  const reserved=challenges.filter(c=>c.set==='exam').map(p=>p.position.seed)
  for(const seed of reserved){
    const start=trainingSeed(seed-1,60)
    assert.ok(start>seed)
    assert.ok(reserved.every(s=>s<start||s>=start+30))
  }
})
