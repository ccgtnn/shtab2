import {plan} from './ice-plan.mjs'
// Portable checkpoint includes the rolling buffer. No runtime imports of these files.
import {gzipSync} from 'node:zlib'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {read} from './ice-games.mjs'
import {validate} from '../src/ai/model.ts'
import assert from 'node:assert/strict'

const folder=process.argv[3]
assert(folder && !folder.startsWith('--'),'Specify export directory')
mkdirSync(folder,{recursive:true})
for(const games of [250,500,750,1000]){
  const model=validate(read('model-'+games))
  const buffer=read('buffer-'+games)
  assert.equal(model.generation,games/50)
  assert.equal(model.path,plan.path)
  assert.equal(buffer.length,4096)
  const checkpoint={games,nextSeed:plan.train+games/2,model,buffer}
  writeFileSync(join(folder,games+'.json.gz'),gzipSync(JSON.stringify(checkpoint),{level:9}))
}
const training=Array.from({length:100},(_,i)=>{
  const {start,values,samples}=read('train-'+i)
  return {start,values,positions:samples.length}
})
writeFileSync(join(folder,'training.json'),JSON.stringify(training)+'\n')
