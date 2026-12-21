// Offline paired comparison. No access to browser archives or champion selection.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initial,hidden,predict,validate,schema} from '../src/ai/model.ts'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'
import {train} from '../src/lab/train.ts'

const [path,file,part='0',parts='1']=process.argv.slice(2)
const index=profiles.findIndex(p=>p.id===path)
assert(index>=0&&schema.length===79)
function play(i,seed,model=null){
  const pair=scheduled(i,seed+index*100,index,-1,true)
  const it=game(pair,[model,null],96)
  let result=it.next()
  while(!result.done)result=it.next()
  const {winner,samples}=result.value
  return {pair,score:winner<0?.5:Number(winner===pair.seat),samples:samples.filter(s=>s.seat===pair.seat)}
}
if(!file){
  const samples=Array.from({length:30},(_,i)=>play(i,42180001).samples).flat().slice(-4096)
  const base=initial(path)
  // With zero inputs and zero weights the extra rows have exactly zero gradient.
  const old=await train({...base,w:base.w.map((v,i)=>i<67*hidden?v:0)},
    samples.map(({x,y})=>({x:x.map((v,i)=>i<67?v:0),y})))
  assert(old.w.slice(67*hidden).every(v=>v===0))
  const current=await train(base,samples)
  console.log(JSON.stringify({size:samples.length,models:[old,current]}))
}else{
  const models=JSON.parse(readFileSync(file,'utf8')).models.map(validate)
  assert(models.length===2&&models.every(m=>m.path===path))
  for(let i=0;i<60;i++){
    if(Math.floor(i/2)%Number(parts)!==Number(part))continue
    const {pair,score,samples}=play(i,1421800010)
    const turns=samples.filter(({x},j)=>!j||x[1]!==samples[j-1].x[1])
    const errors=models.map(m=>turns.reduce((sum,{x,y})=>sum+(predict(m,x)-y)**2,0)/turns.length)
    console.log(JSON.stringify({pair,scores:[score,...models.map(m=>play(i,1421800010,m).score)],errors}))
  }
}
