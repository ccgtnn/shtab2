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

export function pairedRisk(costs:number[],edges:number[],hand:number,pile:number,defeat:number){
  const k=Math.min(10,hand+Number(pile>0))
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
