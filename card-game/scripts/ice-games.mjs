import {researchScore} from './arch-model.mjs'
import {plan} from './ice-plan.mjs'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {profiles} from '../src/lab/schedule.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {run} from './specialist-games.mjs'

const root=isMainThread?process.argv[2]:workerData
assert(root && !root.startsWith('--'),'Specify experiment directory')
export const dir=isMainThread && plan.folder!=='ice'?join(root,plan.folder):root
export const has=name=>existsSync(join(dir,name+'.json'))
export function read(name){
  const data=JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  // Original ice blocks predate the explicit profile field.
  if(data.lines)assert.equal(data.path??'ice',plan.path)
  return data
}
export function save(name,data){
  const file=join(dir,name+'.json')
  writeFileSync(file+'.tmp',JSON.stringify(data))
  renameSync(file+'.tmp',file)
}
const index=profiles.findIndex(p=>p.id===plan.path)
assert(index>=0 && profiles.length===16)
assert.equal(trainingSeed(plan.train,1000),plan.train)
assert.equal(trainingSeed(plan.curve,300),plan.curve)

if(!isMainThread){
  parentPort.on('message',({name,start,model,collect,compare})=>{
    const samples=collect?[]:undefined
    const score=model?.key?researchScore(model,plan.path):undefined
    const {values,lines,forks}=run(index,start,10,score?null:model,samples,true,compare,score)
    save(name,{start,values,lines,samples,forks,path:plan.path})
    parentPort.postMessage(name)
  })
}

export async function play(tasks){
  mkdirSync(dir,{recursive:true})
  const queue=tasks.filter(t=>!has(t.name))
  await Promise.all(Array.from({length:Math.min(7,queue.length)},()=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:dir,argv:process.argv.slice(2)})
    function next(){
      if(queue.length)worker.postMessage(queue.shift())
      else worker.terminate().then(resolve,reject)
    }
    worker.on('error',reject).on('message',next)
    next()
  })))
}
export const blocks=(prefix,seed,n,model=null,collect=false)=>Array.from({length:n},(_,i)=>({
  name:prefix+'-'+i,start:seed+5*i,model,collect
}))
