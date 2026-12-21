import {rolloutReference} from './preference-reference.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {plan} from './ice-plan.mjs'
import {dir,read,save,has} from './ice-games.mjs'
import {initial,validate} from '../src/ai/model.ts'
import {train} from '../src/lab/train.ts'
import {attach,measure,split} from './preference-metrics.mjs'

assert(plan.folder!=='ice')
const archive=name=>readFileSync(new URL('../docs/'+plan.folder+'/'+name,import.meta.url))
const history=JSON.parse(archive('training.json'))
const judge=Array.from({length:6},(_,i)=>{
  const b=read('judge-'+i)
  assert.equal(b.start,plan.train+1700000+5*i)
  return b.samples
}).flat()
const report={path:plan.path,positions:0,pairs:0,judge:judge.length,curve:[]}
const rollout=process.argv.includes('--rollout')
const priority=process.argv.includes('--priority')
if(priority)assert(rollout)
const refRun=priority?rolloutReference(plan.path):null
if(priority)report.priority=true
if(rollout)report.forks=[]
const checkpoints=[]
let model=initial(plan.path),buffer=[]
for(let cycle=1;cycle<=20;cycle++){
  for(let i=5*cycle-5;i<5*cycle;i++){
    const {start,values,samples,forks}=read('paired-'+i)
    assert.equal(Boolean(forks),rollout,'Use a separate study directory')
    if(rollout){
      assert.equal(forks.length,10)
      if(priority)assert.deepEqual(forks,refRun.learning.forks.slice(i*10,i*10+10))
      assert.equal(forks.reduce((n,f)=>n+f.changed,0),samples.filter(s=>s.pair).length)
      assert.equal(forks.reduce((n,f)=>n+f.improved,0),samples.filter(s=>s.corrected).length)
      report.forks.push(...forks)
    }
    assert.equal(start,plan.train+i*5)
    assert.deepEqual({start,values,positions:samples.length},history[i])
    report.positions+=samples.length
    report.pairs+=samples.filter(s=>s.pair).length
    buffer=buffer.concat(samples).slice(-4096)
  }
  const games=cycle*50,key=(priority?'priority-':'pref-')+games
  model=has(key)?validate(read(key)):await train(model,buffer,priority)
  assert.equal(model.path,plan.path)
  assert.equal(model.generation,cycle)
  if(!has(key))save(key,model)
  if(cycle%5)continue
  const ref=JSON.parse(gunzipSync(archive(games+'.json.gz')))
  const {plain,labels}=split(buffer)
  assert.deepEqual(plain,ref.buffer)
  assert.deepEqual(attach(ref.buffer,labels),buffer)
  if(!rollout)assert(labels.length>0)
  if(priority){
    const ordinary=refRun.snapshots[cycle/5-1]
    assert.deepEqual(labels,ordinary.labels)
    ref.model=ordinary.model
  }
  checkpoints.push({games,nextSeed:ref.nextSeed,model,labels})
  report.curve.push({games,inBuffer:labels.length,A:measure(ref.model,judge),P:measure(model,judge)})
}
writeFileSync(join(dir,'preferences.json.gz'),gzipSync(JSON.stringify(checkpoints),{level:9}))
save('learning',report)
console.log(JSON.stringify(report))
