// One isolated batch of first-generation specialists. No browser storage.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {initial,validate} from '../src/ai/model.ts'
import {profiles,scheduled,trainingSamples} from '../src/lab/schedule.ts'
import {controlBudget,drawBlock,qualify} from '../src/lab/selection.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {game} from '../src/lab/series.ts'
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
function run(index,start,count,model,memory){
  const values=[],lines=[]
  let ms=0,n=0
  for(let i=0;i<count;i++){
    const pair=scheduled(i,start,index,-1,true)
    assert.equal(pair.seat?pair.second:pair.first,index)
    const it=game(pair,[model,null],controlBudget)
    let step=it.next()
    while(!step.done)step=it.next()
    const {samples,winner,thinking,decisions}=step.value
    if(!memory)lines.push(createHash('sha256').update(JSON.stringify(step.value.record.moves)).digest('hex'))
    if(memory)memory.push(...trainingSamples(samples,pair.seat))
    values.push(winner<0?.5:Number(winner===pair.seat))
    ms+=thinking
    n+=decisions
  }
  return {values,ms,n,lines}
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
