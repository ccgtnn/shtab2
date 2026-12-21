import {challenges} from './challenges.ts'
import {profiles} from './schedule.ts'
import type {Entry} from '../ai/archive.ts'
import type {Sample} from '../ai/model.ts'

// Skip whole seed ranges so both seat orders stay together.
const reserved=challenges.filter(p=>p.set==='exam').map(p=>p.position.seed).sort((a,b)=>a-b)
export function trainingSeed(seed:number,count:number){
  for(const code of reserved)if(code>=seed&&code<seed+Math.ceil(count/2))seed=code+1
  return seed
}

export function tracks(a:number,parents:(Entry|undefined)[],specialize:boolean,left?:Entry){
  const targets=specialize&&a<0?profiles.map((_,i)=>i):[a]
  return targets.map(index=>{
    const path=specialize?profiles[index].id:undefined
    const parent=specialize&&a<0?parents[index]:left
    if(parent&&parent.model.path!==path)throw Error('Выберите модель своего архетипа')
    return {index,path,parent,memory:[] as Sample[]}
  })
}

export function eligible(seed:number){
  return Number.isInteger(seed)&&seed>0&&seed<200000000&&trainingSeed(seed,2)===seed
}
