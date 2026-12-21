import {run} from './specialist-games.mjs'
// One isolated batch of first-generation specialists. No browser storage.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {initial,validate} from '../src/ai/model.ts'
import {profiles} from '../src/lab/schedule.ts'
import {drawBlock,qualify} from '../src/lab/selection.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {train} from '../src/lab/train.ts'

const [dir,mode,...args]=process.argv.slice(2)
assert(dir&&['init','train','select'].includes(mode),'Use: DIR init [seed] | DIR train|select [indices...]')
const read=file=>JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'))
const save=(file,data)=>writeFileSync(join(dir,file+'.json'),JSON.stringify(data),{flag:'wx'})
const codes=new Set()
if(mode==='init'){
  const first=Number(args[0]??31000001)
  assert(Number.isInteger(first)&&first>0&&first+profiles.length*30<=2e8)
  mkdirSync(join(dir,'models'),{recursive:true})
  let next=first
  save('seeds',profiles.map(({id})=>{
    const start=trainingSeed(next,60)
    next=start+30
    return {id,start,control:drawBlock(codes)}
  }))
  process.exit(0)
}
const seeds=read('seeds')
assert.equal(seeds.length,profiles.length)
for(const [i,{id,start,control}] of seeds.entries()){
  assert.equal(profiles[i].id,id)
  assert.equal(trainingSeed(start,60),start)
  assert(Number.isInteger(start)&&start>0&&start<2e8&&control>=1e9&&control<4e9&&control%100===0)
  for(const [seed,n] of [[start,30],[control,75]])for(let k=seed;k<seed+n;k++){
    assert(!codes.has(k))
    codes.add(k)
  }
}
const indices=args.length?args.map(Number):profiles.map((_,i)=>i)
assert(indices.every(i=>Number.isInteger(i)&&profiles[i])&&new Set(indices).size===indices.length)
for(const index of indices){
  const {id,start,control}=seeds[index]
  const name='models/'+id
  if(mode==='train'){
    const memory=[]
    const result=run(index,start,60,null,memory)
    assert.equal(memory.length,result.n)
    const samples=memory.slice(-4096)
    const model=await train(initial(id),samples)
    assert(model.v.some(Boolean))
    save(name,model)
    save(id+'-training',{...result,positions:samples.length})
  }else{
    const model=validate(read(name))
    assert.equal(model.path,id)
    assert.equal(model.generation,1)
    const trials=[]
    const selection=await qualify({id,model},undefined,control,async(label,entry,count,seed)=>{
      const result=run(index,seed,count,entry?.model??null)
      trials.push({label,seed,...result})
      return result.values
    })
    const changed=selection.rounds.map((_,i)=>{
      const [bot,base]=trials.slice(2*i,2*i+2)
      return bot.lines.filter((line,j)=>line!==base.lines[j]).length
    })
    save(id+'-selection',{selection,changed,trials:trials.map(({lines,...stats})=>stats)})
  }
  console.log(mode,id)
}
