// Sample without replacement. Keep the original order and RNG state when all fit.
export function sample<T>(pool:readonly T[],limit:number,random:()=>number){
  if(pool.length<=limit)return pool.slice()
  const remaining=pool.slice()
  return Array.from({length:limit},()=>remaining.splice(Math.floor(random()*remaining.length),1)[0])
}
