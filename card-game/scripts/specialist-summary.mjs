// Compare the same deck and seat against the same tactical opponent.
// Never pool the selected finalists' confirmation games with screening.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {profiles} from '../src/lab/schedule.ts'
import {qualify} from '../src/lab/selection.ts'

const read=name=>JSON.parse(readFileSync(join(process.argv[2],name+'.json'),'utf8'))
const seeds=read('seeds')
const rows=[],totals=[]
for(const [index,{id,name}] of profiles.entries()){
  const {positions}=read(id+'-training')
  const {selection,trials,changed}=read(id+'-selection')
  const seed=seeds[index]
  assert.equal(seed.id,id)
  let trial=0
  const check=await qualify({id,model:{path:id}},undefined,seed.control,async(label,entry,count,start)=>{
    const row=trials[trial++]
    assert.equal(row.label,label)
    assert.equal(row.seed,start)
    assert(row.values.every(x=>[0,.5,1].includes(x)))
    return row.values
  })
  assert.deepEqual(JSON.parse(JSON.stringify(check)),selection)
  assert.equal(trial,trials.length)
  for(const [i,{scores,against:[c]}] of selection.rounds.entries()){
    const total=totals[i]??={games:0,changed:0,different:0,better:0,worse:0,tied:0,
      scores:[0,0],time:[0,0],decisions:[0,0]}
    const pair=trials.slice(i*2,i*2+2)
    const different=pair[0].values.filter((v,k)=>v!==pair[1].values[k]).length
    assert(different<=changed[i]&&changed[i]<=pair[0].values.length)
    total.games+=pair[0].values.length
    total.changed+=changed[i]
    total.different+=different
    for(const key of ['better','worse','tied'])total[key]+=c[key]
    for(const [side,t] of pair.entries()){
      total.scores[side]+=scores[side]
      total.time[side]+=t.ms
      total.decisions[side]+=t.n
    }
    rows.push({name,positions,stage:i+1,points:scores.join('/'),changed:changed[i],different,
      pairs:[c.better,c.worse,c.tied].join('/'),p:c.p,promoted:selection.promoted})
  }
}
console.table(rows)
for(const t of totals)console.log({...t,ms:t.time.map((v,i)=>v/t.decisions[i])})
