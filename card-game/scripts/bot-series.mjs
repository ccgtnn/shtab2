import {Match} from '../src/arena/match.ts'
import {arenaDeck} from '../src/arena/catalog.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {releaseDecks,shuffleSource} from '../src/release/duelDecks.ts'
import {layout,observe,execute,settle,actions} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

const pool=discoveryCatalog({}),decks=releaseDecks(pool)
const games=Number(process.argv[2]??12)
const results={wins:0,losses:0,draws:0,turns:0,positions:0}
const start=performance.now()
for(let i=0;i<games;i++){
  const seat=i%2,n=Math.floor(i/2)
  const pair=[decks[n%6],decks[(n+1+Math.floor(n/6))%6]]
  if(seat)pair.reverse()
  const g=new Match(arenaDeck(pool),100,pool)
  g.random=shuffleSource(String(n+100))
  g.startDuel(pair[0].cards,pair[1].cards,shuffleSource(String(n+1)),pair.map(d=>d.faction))
  while(!g.arena.closed){
    if(!settle(g)||g.duel.turn>120)throw Error('Turn '+g.duel.turn)
    for(let k=0;!g.arena.closed;k++){
      if(k>40)throw Error('Action loop')
      const b=layout(g)
      const position=observe(g)
      let move
      if(g.duel.active.seat===seat){
        const line=plan(position)
        results.positions+=line.visited
        move=line.steps[0]
      }else move=actions(position)[0]
      if(!move)break
      if(!execute(g,move,b)||!settle(g,move))throw Error(JSON.stringify({i,turn:g.duel.turn,move}))
    }
    if(!g.arena.closed&&!g.turn())throw Error('End turn failed')
  }
  results.turns+=g.duel.turn
  const a=g.arena
  const winner=a.shown[a.ownHero]?g.duel.active:a.shown[a.enemyHero]?g.duel.rival:null
  results[!winner?'draws':winner.seat===seat?'wins':'losses']++
}
console.log({games,...results,seconds:(performance.now()-start)/1000})
