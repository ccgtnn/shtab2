// Run from card-game at #124 with its full Git history. No historical files on disk.
import {execFileSync} from 'node:child_process'
import {registerHooks} from 'node:module'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {playDecks} from '../src/release/duelDecks.ts'
import {recording,restore,advance,maxTurns,maxCommands} from '../src/lab/positions.ts'
import {observe} from '../src/ai/simulator.ts'

const refs=[
  '3e121d5c7b139a7cd856e85f311fc09e1938dba0',
  '5ecfba918bfb6fdbaffd6431c6bc6710aa01569a',
  'f2fc55338d16b686d4b40a12a15de4ca58f5faa0',
  '1ad1752345f8900878fdc77b34ef4235c67ef5df'
]
execFileSync('git',['diff','--exit-code','--quiet',refs.at(-1),'--','src','content'])
// Preserve one simulator and forecast (including projectedDraws and estimates).
const hooks=registerHooks({
  resolve(specifier,context,next){
    const result=next(specifier,context)
    const ref=context.parentURL && new URL(context.parentURL).searchParams.get('ref')
    if(ref && /\/src\/ai\/(?!simulator\.ts$|forecast\.ts$)\w+\.ts$/.test(result.url))
      return {...result,url:result.url+'?ref='+ref}
    return result
  },
  load(url,context,next){
    const ref=new URL(url).searchParams.get('ref')
    if(!ref)return next(url,context)
    assert(refs.includes(ref))
    const path=new URL(url).pathname.split('/').at(-1)
    const source=execFileSync('git',['show',ref+':card-game/src/ai/'+path],{encoding:'utf8'})
    return {source,format:'module-typescript',shortCircuit:true}
  }
})
const plans=[]
for(const ref of refs)plans.push((await import('../src/ai/tactics.ts?ref='+ref)).plan)
hooks.deregister()
const decks=playDecks([])
function play(record,seats){
  const g=restore(record),a=g.arena,d=g.duel
  const stats=seats.map(()=>({ms:0,n:0,visits:0}))
  let count=0
  while(!a.closed){
    assert(d.turn<=maxTurns && ++count<=maxCommands)
    const seat=d.active.seat,plan=plans[seats[seat]],s=stats[seat]
    const view=observe(g),secret=g.secrets.count(a.enemyHero)>0
    const start=performance.now()
    const {steps,visited}=plan(view,96,secret)
    s.ms+=performance.now()-start
    s.n++
    assert(visited>=0 && visited<=96)
    s.visits+=visited
    if(!steps.length)count=0
    advance(g,steps[0]??null)
  }
  const winner=a.shown[a.ownHero]?d.active.seat:a.shown[a.enemyHero]?d.rival.seat:-1
  return {winner,stats}
}
const shard=Number(process.argv[2]??0),total=Number(process.argv[3]??1)
assert(Number.isInteger(total)&&total>=1&&total<=120)
assert(Number.isInteger(shard)&&shard>=0&&shard<total)
assert.equal(decks.length,16)
let index=0
const seeds=new Set()
for(const offset of [5,9,1,2,3,4,6,8])for(let i=0;i<(offset===8?8:16);i++){
  const first=decks[i].id,second=decks[(i+offset)%16].id
  const seed=createHash('sha256').update('VBII-lab-20261221-'+index).digest().readUInt32BE()
  assert(seed && !seeds.has(seed))
  seeds.add(seed)
  if(index++%total!==shard)continue
  const record=recording(seed,first,second)
  for(let x=0;x<3;x++)for(let y=x+1;y<4;y++){
    const games=[play(record,[x,y]),play(record,[y,x])]
    console.log(JSON.stringify({seed,first,second,x,y,games}))
  }
}
assert.equal(index,120)
