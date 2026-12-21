// Three policies trained on identical deals. No writes to the browser archive.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initial,validate} from '../src/ai/model.ts'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'
import {rollouts} from '../src/lab/rollouts.ts'
import {train} from '../src/lab/train.ts'

const [mode,path,file='-',part='0',parts='1']=process.argv.slice(2)
const index=profiles.findIndex(p=>p.id===path),k=Number(part),n=Number(parts)
assert(index>=0&&Number.isInteger(k)&&Number.isInteger(n)&&k>=0&&k<n)
const read=()=>readFileSync(file,'utf8')
function finish(it){
  let step=it.next()
  while(!step.done)step=it.next()
  return step.value
}
if(mode==='train'){
  const rows=read().trim().split('\n').map(s=>JSON.parse(s)).sort((a,b)=>a.i-b.i)
  assert(rows.length===30&&rows.every((r,i)=>r.i===i&&r.path===path))
  const samples=rows.flatMap(r=>r.samples).slice(-4096)
  const models=[]
  for(const key of ['none','short','pair']){
    models.push(await train(initial(path),samples.map(s=>({x:s.x,y:s.y,pair:s[key]}))))
  }
  const total=key=>rows.reduce((sum,r)=>sum+r.stats[key],0)
  console.log(JSON.stringify({size:samples.length,short:samples.filter(s=>s.short).length,
    checked:total('checked'),changed:total('changed'),improved:total('improved'),models}))
}else{
  const collect=mode==='collect'
  assert(collect||mode==='test')
  const models=collect?[]:JSON.parse(read()).models.map(validate)
  if(!collect)assert(models.length===3&&models.every(m=>m.path===path&&m.generation===1))
  for(let i=0;i<(collect?30:60);i++){
    if(Math.floor(i/2)%n!==k)continue
    const pair=scheduled(i,(collect?42200001:1422100010)+index*100,index,-1,true)
    if(collect){
      const result=finish(game(pair,[null,null],96,undefined,'own'))
      const short=result.samples.map(s=>s.pair)
      for(const s of result.samples)delete s.pair
      const stats=finish(rollouts(result,[null,null],96,pair.seat))
      const samples=result.samples.map((s,j)=>({...s,short:short[j]})).filter(s=>s.seat===pair.seat)
      assert.equal(samples.filter(s=>s.pair).length,stats.changed)
      console.log(JSON.stringify({path,i,stats,samples}))
    }else{
      const scores=[null,...models].map(m=>{
        const {winner}=finish(game(pair,[m,null],96))
        return winner<0?.5:Number(winner===pair.seat)
      })
      console.log(JSON.stringify({pair,scores}))
    }
  }
}
