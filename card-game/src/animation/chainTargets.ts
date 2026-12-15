// A private Mulberry32 stream shuffles combat IDs once. Skipping a later death
// consumes no random numbers and leaves the remaining order uniform.
export function lightningOrder(first:number,live:number[],seed:number){
  const pool=live.filter(id=>id!==first)
  for(let i=pool.length-1;i>0;i--){
    seed=(seed+0x6d2b79f5)>>>0
    let x=Math.imul(seed^(seed>>>15),1|seed)
    x^=x+Math.imul(x^(x>>>7),61|x)
    const j=Math.floor(((x^(x>>>14))>>>0)/4294967296*(i+1))
    const swap=pool[j]
    pool[j]=pool[i]
    pool[i]=swap
  }
  return [first,...pool]
}

export class ChainSeeds{
  private counter:number
  private last=''
  constructor(initial=0){this.counter=initial>>>0}
  choose(first:number,live:number[],replay?:number){
    let seed=replay??this.counter
    let path=lightningOrder(first,live,seed)
    // Even two different seeds can produce the same five visible jumps.
    if(replay===undefined){
      while(path.length>2&&path.slice(0,5).join()===this.last){
        seed=(seed+1)>>>0
        path=lightningOrder(first,live,seed)
      }
      this.counter=(seed+1)>>>0
    }
    this.last=path.slice(0,5).join()
    return {seed,path}
  }
}
