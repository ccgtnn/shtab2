import {plan} from './ice-plan.mjs'
import {stats,brier} from './ice-stats.mjs'
import {play,blocks,read,save,has} from './ice-games.mjs'
import {initial,validate} from '../src/ai/model.ts'
import {train} from '../src/lab/train.ts'
import assert from 'node:assert/strict'

const training=blocks('train',plan.train,100,null,true)
const base=blocks('base',plan.curve,30,null,true)
await play([...training,...base])

const models=[]
let model=initial(plan.path),buffer=[]
for(let cycle=1;cycle<=20;cycle++){
  for(const {name,start} of training.slice(5*cycle-5,5*cycle)){
    const block=read(name)
    assert.equal(block.start,start)
    buffer=buffer.concat(block.samples).slice(-4096)
  }
  const key='model-'+cycle*50
  model=has(key)?validate(read(key)):await train(model,buffer)
  assert.equal(model.path,plan.path)
  assert.equal(model.generation,cycle)
  if(!has(key))save(key,model)
  if(cycle%5===0){
    const games=cycle*50
    save('buffer-'+games,buffer)
    models.push({games,model,tasks:blocks('check'+games,plan.curve,30,model)})
    console.log('saved',games)
  }
}
await play(models.flatMap(m=>m.tasks))
const control=base.map(t=>read(t.name))
const samples=control.flatMap(b=>b.samples)
const baseline=control.flatMap(b=>b.values)
const report={baseline,positions:samples.length,curve:[]}
for(const {games,model,tasks} of models){
  const values=[],changed=[]
  for(const [i,{name,start}] of tasks.entries()){
    const block=read(name)
    assert.equal(block.start,start)
    assert.equal(control[i].start,start)
    block.lines.forEach((line,j)=>{
      if(line!==control[i].lines[j])changed.push(i*10+j)
      else assert.equal(block.values[j],control[i].values[j])
    })
    values.push(...block.values)
  }
  const row={games,...stats(values,baseline),train:brier(model,read('buffer-'+games)),
    hold:brier(model,samples),different:changed.length}
  console.log(row)
  report.curve.push({...row,values,changed})
}
save('report',report)
