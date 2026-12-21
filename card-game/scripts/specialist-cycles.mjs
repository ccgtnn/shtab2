// Three fixed training cycles. Selection never feeds back into the experiment.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {initial} from '../src/ai/model.ts'
import {profiles} from '../src/lab/schedule.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {train} from '../src/lab/train.ts'
import {run} from './specialist-games.mjs'

const [dir,...args]=process.argv.slice(2)
assert(dir)
for(const index of args.length?args.map(Number):profiles.keys()){
  const {id}=profiles[index]
  let model=initial(id)
  const memory=[],history=[]
  for(let cycle=0;cycle<3;cycle++){
    const start=31000001+30*(cycle*profiles.length+index)
    assert.equal(trainingSeed(start,60),start)
    const result=run(index,start,60,null,memory)
    memory.splice(0,Math.max(0,memory.length-4096))
    model=await train(model,memory)
    assert.equal(model.generation,cycle+1)
    const folder=join(dir,String(model.generation))
    mkdirSync(folder,{recursive:true})
    writeFileSync(join(folder,id+'.json'),JSON.stringify(model),{flag:'wx'})
    history.push({start,decisions:result.n,buffer:memory.length})
    console.log(id,model.generation,result.n)
  }
  writeFileSync(join(dir,id+'-history.json'),JSON.stringify(history),{flag:'wx'})
}
