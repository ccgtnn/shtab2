// Matched trajectory on fixed opponents. Only generation 3 is eligible.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {validate} from '../src/ai/model.ts'
import {profiles} from '../src/lab/schedule.ts'
import {compare,qualify} from '../src/lab/selection.ts'
import {run} from './specialist-games.mjs'

const [dir,mode,...args]=process.argv.slice(2)
const read=file=>JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'))
const save=(file,data)=>writeFileSync(join(dir,file+'.json'),JSON.stringify(data),{flag:'wx'})
const seeds=read('seeds')
assert.deepEqual(seeds.map(s=>s.id),profiles.map(p=>p.id))
assert.equal(new Set(seeds.map(s=>s.control)).size,profiles.length)
for(const {control} of seeds)assert(control>=1e9&&control<4e9&&control%100===0)
const total=values=>values.reduce((a,b)=>a+b,0)
function model(id,generation){
  if(!generation)return null
  const bot=validate(read(generation+'/'+id))
  assert(bot.path===id&&bot.generation===generation)
  return bot
}
function screen(index){
  const {id,control}=seeds[index]
  const games=[0,1,2,3].map(g=>run(index,control,30,model(id,g)))
  const results=games.map(({lines,...stats})=>({...stats,
    changed:lines.filter((line,i)=>line!==games[0].lines[i]).length}))
  save(id+'-screen',results)
  console.log(id,...results.map(r=>total(r.values)))
}
function block(index,k){
  const {id,control}=seeds[index]
  const start=control+15+k*15
  save(id+'-confirm-'+k,[3,0].map(g=>run(index,start,30,model(id,g)).values))
}
function finalists(){
  return seeds.flatMap(({id},i)=>{
    const scores=read(id+'-screen').map(r=>total(r.values))
    return scores[3]>scores[0]?[i]:[]
  })
}
async function report(){
  const all=[[],[],[],[]]
  for(const {id,control} of seeds){
    const rows=read(id+'-screen')
    rows.forEach((r,g)=>all[g].push(...r.values))
    const selection=await qualify({id,model:model(id,3)},undefined,control,async(_,entry,count,start)=>{
      if(count===30)return rows[entry?3:0].values
      assert(count===120&&start===control+15)
      return [0,1,2,3].flatMap(k=>read(id+'-confirm-'+k)[entry?0:1])
    })
    console.log(id,rows.map(r=>total(r.values)),selection.promoted,selection.rounds[1]??'')
  }
  console.log('Points',all.map(total))
  for(const [a,b] of [[1,0],[2,0],[3,0],[3,1]]){
    const {better,worse,tied,p}=compare(all[a],all[b])
    const reverse=compare(all[b],all[a])
    const different=all[a].filter((v,i)=>v!==all[b][i]).length
    console.log(a,b,{better,worse,tied,different,twoSided:Math.min(1,2*p,2*reverse.p)})
  }
}
if(mode==='report')await report()
else if(mode==='jobs'){
  for(const i of finalists())for(let k=0;k<4;k++)console.log(4*i+k)
}else{
  assert(mode==='screen'||mode==='confirm')
  for(const n of args.map(Number)){
    assert(Number.isInteger(n)&&n>=0)
    if(mode==='screen')screen(n)
    else{
      const index=Math.floor(n/4)
      assert(finalists().includes(index))
      block(index,n%4)
    }
  }
}
