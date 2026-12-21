import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {rolloutReference} from './preference-reference.mjs'
import assert from 'node:assert/strict'
import {verdict,attach,trainingGaps} from './preference-metrics.mjs'
import {validate} from '../src/ai/model.ts'

const root=process.argv[2],out=join(root,'export')
mkdirSync(out,{recursive:true})
const rounds=['ice-repeat','mammoths'].map(folder=>{
  const load=name=>readFileSync(join(root,folder,name))
  const learning=JSON.parse(load('learning.json'))
  const reference=learning.priority?rolloutReference(learning.path):null
  const control=JSON.parse(load('control.json'))
  const packed=load('preferences.json.gz')
  const checkpoints=JSON.parse(gunzipSync(packed))
  assert.equal(checkpoints.length,4)
  for(const [i,{games,model,labels,nextSeed}] of checkpoints.entries()){
    assert.equal(games,250*(i+1))
    assert.equal(validate(model).path,learning.path)
    const file=new URL('../docs/'+folder+'/'+games+'.json.gz',import.meta.url)
    const base=JSON.parse(gunzipSync(readFileSync(file)))
    assert.equal(nextSeed,base.nextSeed)
    assert.equal(attach(base.buffer,labels).length,4096)
    if(reference)assert.deepEqual(labels,reference.snapshots[i].labels)
    if(learning.forks)learning.curve[i].gaps=trainingGaps(reference?.snapshots[i].model??base.model,model,labels)
  }
  writeFileSync(join(out,learning.path+'.json.gz'),packed)
  return {learning,...control}
})
const test=verdict(rounds)
writeFileSync(join(out,'results.json'),JSON.stringify({test,rounds})+'\n')
console.log(test)
