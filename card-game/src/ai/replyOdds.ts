// One bit per physical spell copy in a public 30-card profile.
// Each edge is a pair that can win in at least one order.
function size(mask:number){
  let n=0
  for(;mask;mask&=mask-1)n++
  return n
}

function choose(n:number,k:number){
  if(k<0||k>n)return 0
  let count=1
  for(let i=1;i<=k;i++)count=count*(n-i+1)/i
  return count
}

// Count hands containing no winning pair and no excluded single.
// Split on holding one endpoint. Holding it excludes all its partners.
function safe(edges:number[],excluded:number,n:number,k:number):number{
  const available=n-size(excluded)
  if(available<k)return 0
  if(k<2)return choose(available,k)
  let pivot=0,partners=0
  for(const edge of edges){
    if(edge&excluded)continue
    if(!pivot)pivot=edge&-edge
    if(edge&pivot)partners|=edge
  }
  if(!pivot)return choose(available,k)
  return safe(edges,excluded|pivot,n,k)+safe(edges,excluded|partners,n,k-1)
}

export function pairedRisk(costs:number[],edges:number[],hand:number,pile:number,defeat:number,known=0,seen=0){
  // Known copies occupy the first bits. A winning pair with one known
  // endpoint reduces to a single unknown threat, two give a certain loss.
  if(seen){
    const unknown=costs.slice(known),remaining:number[]=[]
    let floor=Math.max(0,...costs.slice(0,known))
    for(const edge of edges){
      const rest=edge>>>known
      if(!rest)return defeat
      if((rest&(rest-1))===0)unknown[31-Math.clz32(rest)]=defeat
      else remaining.push(rest)
    }
    if(floor>=defeat)return floor
    return floor+unknownRisk(unknown.map(x=>Math.max(0,x-floor)),remaining,
      hand-seen,pile,defeat-floor,10-seen)
  }
  return unknownRisk(costs,edges,hand,pile,defeat,10)
}

function unknownRisk(costs:number[],edges:number[],hand:number,pile:number,defeat:number,capacity:number){
  const k=Math.min(capacity,hand+Number(pile>0))
  const levels=[...new Set([defeat,...costs.filter(x=>x>0)])].sort((a,b)=>b-a)
  // Use one consistent population even when generated or burned cards
  // leave more relevant catalog copies than observable unseen slots.
  let relevant=edges.reduce((mask,e)=>mask|e,0)
  costs.forEach((cost,i)=>{if(cost>0)relevant|=1<<i})
  const n=Math.max(hand+pile,size(relevant)),hands=choose(n,k)
  let excluded=0,total=0
  for(const [i,level] of levels.entries()){
    for(let j=0;j<costs.length;j++)if(costs[j]>=level)excluded|=1<<j
    const probability=1-safe(edges,excluded,n,k)/hands
    total+=(level-(levels[i+1]??0))*probability
  }
  return total
}
