import type {Entry,Comparison,Selection} from '../ai/archive.ts'
import {profiles} from './schedule.ts'

const field=profiles.length-1
export const controlBudget=96

// One observation per deal. Sum the fair-coin upper tail over non-tied deals.
export function compare(a:number[],b:number[]):Comparison{
  if(!a.length||a.length!==b.length||a.length%2)throw Error('Неполная пара')
  let better=0,worse=0,delta=0
  const wins=new Set<number>()
  for(let i=0;i<a.length;i+=2){
    const diff=a[i]+a[i+1]-b[i]-b[i+1]
    delta+=diff
    if(diff>0){better++;wins.add(i/2%field)}
    if(diff<0)worse++
  }
  const n=better+worse
  let term=2**-n,p=term
  for(let i=1;i<=worse;i++){
    term*= (n-i+1)/i
    p+=term
  }
  return {better,worse,tied:a.length/2-n,margin:delta/a.length,p,rivals:wins.size}
}
export const passes=(c:Comparison)=>c.better+c.worse>=8&&c.rivals>=3&&c.margin>=.02&&c.p<=.01

// Each block reserves both rounds, outside the user/training seed range.
export function drawBlock(used:Set<number>){
  for(;;){
    const seed=1000000000+crypto.getRandomValues(new Uint32Array(1))[0]%30000000*100
    if(!used.has(seed)){used.add(seed);return seed}
  }
}

type Trial=(label:string,entry:Entry|undefined,count:number,seed:number)=>Promise<number[]>
export async function qualify(candidate:Entry,incumbent:Entry|undefined,seed:number,play:Trial){
  const path=candidate.model.path
  if(!path||incumbent&&(incumbent.model.path!==path||candidate.id===incumbent.id))throw Error('Неверный участник отбора')
  const result:Selection={path,candidate:candidate.id,incumbent:incumbent?.id,budget:controlBudget,rounds:[],promoted:false}
  for(const confirm of [false,true]){
    const count=field*(confirm?8:2)
    const phase=confirm?'Подтверждение':'Отбор'
    const scores:number[]=[]
    const series:number[][]=[]
    for(const [i,entry] of [candidate,undefined,...(incumbent?[incumbent]:[])].entries()){
      const values=await play(phase+' · '+['претендент','тактик','чемпион'][i],entry,count,seed)
      if(values.length!==count)throw Error('Незавершённый отбор')
      scores.push(values.reduce((a,b)=>a+b,0))
      series.push(values)
    }
    const against=series.slice(1).map(other=>compare(series[0],other))
    result.rounds.push({seed,scores,against})
    if(confirm)result.promoted=against.every(passes)
    else if(against.some(c=>c.margin<=0))break
    seed+=count/2
  }
  return result
}
