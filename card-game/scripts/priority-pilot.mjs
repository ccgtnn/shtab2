// Reuse the fixed training sets of the rollout pilot. Test only on new starts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initial,predict,validate} from '../src/ai/model.ts'
import {rollouts} from '../src/lab/rollouts.ts'
import {train} from '../src/lab/train.ts'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'

const [mode,path,file,part='0',parts='1']=process.argv.slice(2)
const index=profiles.findIndex(p=>p.id===path),k=Number(part),n=Number(parts)
assert(index>=0&&Number.isInteger(k)&&Number.isInteger(n)&&k>=0&&k<n)
const input=readFileSync(file,'utf8')
if(mode==='train'){
  const rows=input.trim().split('\n').map(s=>JSON.parse(s)).sort((a,b)=>a.i-b.i)
  assert(rows.length===30&&rows.every((r,i)=>r.i===i&&r.path===path))
  for(const row of rows){
    const pairs=row.samples.filter(s=>s.pair)
    // V0.16.20 logs omit the direction. A changed loss can only improve,
    // a changed win can only worsen. Draws require an explicit marker.
    for(const s of pairs)if(s.corrected===undefined){
      assert(s.y===0||s.y===1)
      s.corrected=s.y===0
    }
    assert.equal(pairs.length,row.stats.changed)
    assert.equal(pairs.filter(s=>s.corrected).length,row.stats.improved)
  }
  const samples=rows.flatMap(r=>r.samples).slice(-4096)
  const models=[]
  for(const priority of [false,true])models.push(await train(initial(path),samples,priority))
  const gaps=samples.filter(s=>s.pair).map(({corrected,pair})=>({corrected,
    values:models.map(m=>predict(m,pair.preferred)-predict(m,pair.other))}))
  console.log(JSON.stringify({size:samples.length,gaps,models}))
}else{
  const audit=mode==='audit'
  assert(audit||mode==='test')
  const models=JSON.parse(input).models.map(validate)
  assert(models.length===2&&models.every(m=>m.path===path&&m.generation===1))
  for(let i=0;i<(audit?30:60);i++){
    if(Math.floor(i/2)%n!==k)continue
    const pair=scheduled(i,(audit?43230001:1422200010)+100*index,index,-1,true)
    if(audit){
      // Never feed these held-out labels back to train().
      const it=game(pair,[null,null],96)
      let step=it.next()
      while(!step.done)step=it.next()
      const {samples}=step.value
      const judge=rollouts(step.value,[null,null],96,pair.seat)
      let result=judge.next()
      while(!result.done)result=judge.next()
      const pairs=samples.filter(s=>s.pair)
      const correct=models.map(m=>pairs.filter(({pair:p})=>predict(m,p.preferred)>predict(m,p.other)).length)
      console.log(JSON.stringify({pair,...result.value,correct}))
      continue
    }
    const results=[null,...models].map(model=>{
      const it=game(pair,[model,null],96)
      let step=it.next()
      while(!step.done)step=it.next()
      const {winner,record}=step.value
      return {score:winner<0?.5:Number(winner===pair.seat),line:JSON.stringify(record.moves)}
    })
    console.log(JSON.stringify({pair,scores:results.map(r=>r.score),different:results[1].line!==results[2].line}))
  }
}
