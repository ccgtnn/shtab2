import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {plan} from './ice-plan.mjs'
import {read,save,has} from './ice-games.mjs'
import {create,probability} from './arch-model.mjs'
import {fit} from './arch-fit.mjs'
import {total} from './ice-stats.mjs'

const key=process.argv[3],long=process.argv.includes('--long')
const archive=path=>readFileSync(new URL('../docs/'+plan.folder+'/'+path,import.meta.url))
const history=JSON.parse(archive('training.json'))
let model=create(key,plan.path),buffer=[]
for(let cycle=1;cycle<=(long?20:3);cycle++){
  for(let i=5*(cycle-1);i<5*cycle;i++){
    const {start,values,samples}=read('train-'+i)
    assert.deepEqual({start,values,positions:samples.length},history[i])
    buffer=buffer.concat(samples).slice(-4096)
  }
  const name=key+'-'+cycle*50
  model=has(name)?read(name):await fit(model,buffer)
  assert.equal(model.key,key)
  assert.equal(model.generation,cycle)
  assert.equal(model.path,plan.path)
  if(cycle%5===0){
    const ref=JSON.parse(gunzipSync(archive(cycle*50+'.json.gz')))
    assert.deepEqual(ref.buffer,buffer)
    if(key==='A'){
      assert.deepEqual(model.weights[0],ref.model.w)
      assert.deepEqual(model.v,ref.model.v)
    }
  }
  if(!has(name))save(name,model)
}
if(!long){
  const samples=Array.from({length:6},(_,i)=>read('probe-'+i).samples).flat()
  const score=x=>probability(model,x)
  const pairs=samples.flatMap(s=>s.pair?[s.pair]:[])
  assert(pairs.length)
  const right=total(pairs.map(p=>(1+Math.sign(score(p.preferred)-score(p.other)))/2))
  const brier=total(samples.map(s=>(score(s.x)-s.y)**2))/samples.length
  save('probe'+key,{key,positions:samples.length,brier,right,pairs:pairs.length})
}
