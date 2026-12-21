type Score={tries:number,wins:number,best:number}
const key='voidbreakers.lab.puzzles.v1'
const scores=new Map<string,Score>()
export function score(id:string){
  const cached=scores.get(id)
  if(cached)return cached
  let value={tries:0,wins:0,best:0}
  try{
    const {tries,wins,best}=JSON.parse(localStorage.getItem(key+'.'+id)??'{}')
    if([tries,wins,best].every(n=>Number.isSafeInteger(n)&&n>=0)&&wins<=tries)
      value={tries,wins,best}
  }catch{/* Keep playing in memory. */}
  scores.set(id,value)
  return value
}
export function recordProgress(id:string,first:boolean,solution:number){
  const s=score(id)
  if(first)s.tries++
  if(solution){
    s.wins++
    s.best=Math.min(solution,s.best||solution)
  }
  try{localStorage.setItem(key+'.'+id,JSON.stringify(s));return true}
  catch{return false}
}
