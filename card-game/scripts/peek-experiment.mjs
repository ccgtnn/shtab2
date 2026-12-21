// Standalone exhibition only. No learning, archive or champion selection.
import {game} from '../src/lab/series.ts'
import {scheduled} from '../src/lab/schedule.ts'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const shard=Number(process.argv[2]??0),count=Number(process.argv[3]??1)
assert(Number.isInteger(count)&&count>0&&Number.isInteger(shard)&&shard>=0&&shard<count)
const off={percent:0,memory:false}
let n=0
for(let gap=1;gap<=8;gap++)for(let i=0;i<(gap===8?8:16);i++){
  const seed=Number(process.argv[4]??42170001)+n
  if(n++%count!==shard)continue
  for(const seat of [0,1]){
    const pair=scheduled(seat,seed,i,(i+gap)%16,false)
    const results=[undefined,false,true].map(memory=>{
      const options=memory===undefined?undefined:[{percent:50,memory},off]
      const it=game(pair,[null,null],96,options)
      let step=it.next()
      while(!step.done)step=it.next()
      const {winner,record}=step.value
      const hash=createHash('sha256').update(JSON.stringify(record.moves)).digest('hex')
      return {score:winner<0?.5:Number(winner===seat),hash}
    })
    console.log(JSON.stringify({pair,results}))
  }
}
