// Read the combined JSONL output from generations.mjs on stdin.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

function signTest(a,b){
  const n=a+b
  let term=2**-n,sum=term
  for(let k=1;k<=Math.min(a,b);k++){
    term*=(n-k+1)/k
    sum+=term
  }
  return Math.min(1,2*sum)
}
const versions=['0.15.2','0.15.6','0.16.4','0.16.13']
const totals=versions.map(version=>({version,wins:0,draws:0,ms:0,n:0,visits:0}))
const rows=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
assert.equal(rows.length,720)
const deals=new Map(),results=[]
for(let x=0;x<3;x++)for(let y=x+1;y<4;y++){
  const pairs=new Set()
  let wins=0,losses=0,draws=0,won=0,lost=0
  for(const row of rows.filter(r=>r.x===x&&r.y===y)){
    const {seed,first,second,games}=row
    const key=[first,second].sort().join('/')
    assert(first!==second&&!pairs.has(key))
    pairs.add(key)
    if(!deals.has(key))deals.set(key,{seed,first,second})
    assert.deepEqual(deals.get(key),{seed,first,second})
    assert.equal(games.length,2)
    let margin=0
    for(const [i,{winner,stats}] of games.entries()){
      assert([-1,0,1].includes(winner))
      const seats=i?[y,x]:[x,y]
      if(winner===-1){draws++;totals[x].draws++;totals[y].draws++}
      else{
        totals[seats[winner]].wins++
        if(winner===i){wins++;margin++}
        else{losses++;margin--}
      }
      for(const seat of [0,1])for(const field of ['ms','n','visits'])
        totals[seats[seat]][field]+=stats[seat][field]
    }
    if(margin>0)won++
    if(margin<0)lost++
  }
  assert.equal(pairs.size,120)
  results.push({older:versions[x],newer:versions[y],wins,losses,draws,won,lost,
    tied:120-won-lost,p:signTest(won,lost)})
}
assert.equal(deals.size,120)
assert.equal(new Set([...deals.values()].map(d=>d.seed)).size,120)
console.table(results)
console.table(totals.map(({version,wins,draws,n,ms,visits})=>
  ({version,wins,draws,n,ms:ms/n,visits:visits/n})))
