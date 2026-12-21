import {rollouts} from '../src/lab/rollouts.ts'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {profiles,scheduled,trainingSamples} from '../src/lab/schedule.ts'
import {game} from '../src/lab/series.ts'
import {controlBudget} from '../src/lab/selection.ts'

export function run(index,start,count,model,memory,trace=!memory,compare,ownScore){
  const values=[],lines=[],forks=[]
  const replay=compare==='rollout'
  if(replay)assert(memory && !model && !ownScore)
  let ms=0,n=0
  for(let i=0;i<count;i++){
    const pair=scheduled(i,start,index,-1,true)
    assert.equal(pair.seat?pair.second:pair.first,index)
    const it=game(pair,[model,null],controlBudget,undefined,replay?undefined:compare,ownScore)
    let step=it.next()
    while(!step.done)step=it.next()
    const {samples,winner,thinking,decisions}=step.value
    if(replay){
      const branches=rollouts(step.value,[null,null],controlBudget,pair.seat)
      let branch=branches.next()
      while(!branch.done)branch=branches.next()
      forks.push(branch.value)
    }
    if(trace)lines.push(createHash('sha256').update(JSON.stringify(step.value.record.moves)).digest('hex'))
    if(memory)memory.push(...trainingSamples(samples,pair.seat))
    values.push(winner<0?.5:Number(winner===pair.seat))
    ms+=thinking
    n+=decisions
  }
  return {values,ms,n,lines,forks:replay?forks:undefined}
}
