import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {validate,predict} from '../src/ai/model.ts'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'

const [dir,...args]=process.argv.slice(2)
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
const seeds=read('seeds')
export function profile(index){
  const {id,control}=seeds[index]
  assert.equal(id,profiles[index].id)
  const rows=read(id+'-screen')
  const models=[1,2,3].map(g=>{
    const model=validate(read(g+'/'+id))
    assert(model.path===id&&model.generation===g)
    return model
  })
  function replay(i,generation){
    const pair=scheduled(i,control,index,-1,true)
    const it=game(pair,[models[generation-1]??null,null],96)
    let step=it.next()
    while(!step.done)step=it.next()
    const {winner,record,samples}=step.value
    const score=winner<0?.5:Number(winner===pair.seat)
    assert.equal(score,rows[generation].values[i])
    return {record,score,seat:pair.seat,samples:samples.filter(s=>s.seat===pair.seat)}
  }
  return {id,rows,models,replay}
}

// Compare predictions on identical positions played entirely by tactics.
// Only the first decision on each own turn counts. Never train on these labels.
function calibration(index){
  const {id,models,replay}=profile(index)
  const turns=[]
  for(let i=0;i<30;i++){
    const {samples}=replay(i,0)
    let last
    for(const {x,y} of samples){
      const turn=Math.round(x[1]*60)
      if(turn===last)continue
      last=turn
      turns.push({i,turn,y,p:models.map(m=>predict(m,x))})
    }
  }
  console.log(JSON.stringify({id,turns}))
}
if(import.meta.main)for(const i of args.length?args.map(Number):profiles.keys())calibration(i)
