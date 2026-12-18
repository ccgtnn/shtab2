import {validOperations,type Operation,type Sequence} from '../domain/effects/sequence.ts'

// Keep the same step objects when moving, so the editor can follow open sections.
function change(seq:Sequence,steps:Operation[],apply:boolean){
  if(!validOperations(seq.target,steps))return false
  if(apply)seq.steps.splice(0,seq.steps.length,...steps)
  return true
}
export function moveStep(seq:Sequence,i:number,by:-1|1,apply=true){
  const steps=seq.steps.slice(),j=i+by
  if(!steps[i]||!steps[j])return false
  ;[steps[i],steps[j]]=[steps[j],steps[i]]
  return change(seq,steps,apply)
}
export function insertStep(seq:Sequence,i:number,step:Operation){
  const steps=seq.steps.slice()
  if(i<0||i>steps.length)return false
  steps.splice(i,0,structuredClone(step))
  return change(seq,steps,true)
}
export function removeStep(seq:Sequence,i:number,apply=true){
  if(!seq.steps[i])return false
  return change(seq,seq.steps.filter((_,j)=>j!==i),apply)
}
