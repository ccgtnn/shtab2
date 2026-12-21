import assert from 'node:assert/strict'
import {initial,validate} from '../src/ai/model.ts'
import {profiles} from '../src/lab/schedule.ts'
import {qualify} from '../src/lab/selection.ts'
import {trainingSeed} from '../src/lab/training.ts'
import {train} from '../src/lab/train.ts'
import {run} from './specialist-games.mjs'

export function planFor(index){
  return {version:1,path:profiles[index].id,seed:trainingSeed(81000001+index*1000,1000),
    control:1800000000+index*100}
}

export async function specialize(index,store,play=run,fit=train,notify=()=>{}){
  const plan=planFor(index)
  const state=store.read()??{plan,games:0,model:initial(plan.path),buffer:[],scores:{}}
  assert.deepEqual(state.plan,plan,'Несовместимый план обучения')
  state.model=validate(state.model)
  assert.equal(state.model.path,plan.path)
  assert(state.games>=0 && state.games<=1000 && state.games%10===0)
  assert.equal(state.model.generation,Math.floor(state.games/50))
  const commit=message=>{
    store.write(state)
    notify(message)
  }
  while(state.games<1000){
    const samples=[]
    play(index,plan.seed+state.games/2,10,null,samples,false)
    state.buffer=state.buffer.concat(samples).slice(-4096)
    state.games+=10
    if(state.games%50===0)state.model=await fit(state.model,state.buffer)
    commit(state.games+'/1000')
  }
  const candidate={id:plan.path+'-20',model:state.model}
  // Replay qualify from cached scores. Both seats of a deal stay in one block.
  const selection=await qualify(candidate,undefined,plan.control,async(label,entry,count,seed)=>{
    const values=[]
    for(let i=0;i<count;i+=10){
      const start=seed+i/2,key=start+'-'+(entry?'model':'base')
      if(!state.scores[key]){
        state.scores[key]=play(index,start,10,entry?.model??null,undefined,false).values
        commit(label+' '+(i+10)+'/'+count)
      }
      values.push(...state.scores[key])
    }
    return values
  })
  return {model:state.model,selection}
}
