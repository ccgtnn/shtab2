import type {Match} from '../arena/match.ts'
import {actions,replyView,settle} from './simulator.ts'
import {simulate} from './finish.ts'
import {evaluate,win} from './evaluate.ts'
import {pressure} from './continuations.ts'
import {order,reserve} from './objectives.ts'

// Pass on a masked copy. The rival receives only surviving sampled recipes.
// Its ordinary draw is still a placeholder, even on the last card.
export function* counterplay(source:Match,cap:number){
  const root=replyView(source)
  let random=false,visited=1
  root.random=()=>{random=true;return .5}
  if(!root.turn()||!settle(root)||random)return {visited,loss:0,uncertain:true}
  if(root.arena.closed){
    const a=root.arena
    return {visited,loss:!a.shown[source.arena.ownHero]&&a.shown[source.arena.enemyHero]?200:0}
  }
  const baseline=-evaluate(source)
  let peak=evaluate(root)
  let beam=[root]
  for(let depth=0;depth<6&&beam.length&&visited<cap;depth++){
    const next:{game:Match,rank:number}[]=[]
    const queues=beam.map(g=>{
      const moves=order(g,'win',actions(g))
      // Keep a starter before committing every ready attack.
      const starter=moves.findIndex(m=>m.kind!=='attack'&&m.kind!=='power')
      if(starter>0)moves.unshift(...moves.splice(starter,1))
      return moves
    })
    const width=Math.max(1,Math.ceil((cap-visited)/3))
    for(let i=0;i<width&&visited<cap;i++){
      const j=i%beam.length
      const index=queues[j].length?j:queues.findIndex(q=>q.length)
      if(index<0)break
      yield
      visited++
      const result=simulate(beam[index],queues[index].shift()!)
      if(!result||result.uncertain)continue
      const g=result.game,value=evaluate(g)
      if(value===win)return {visited,loss:200}
      peak=Math.max(peak,value)
      if(!g.arena.closed)next.push({game:g,rank:value+pressure(g)+reserve(g,'win')*.2})
    }
    beam=next.sort((a,b)=>b.rank-a.rank).slice(0,2).map(x=>x.game)
  }
  return {visited,loss:Math.min(40,Math.max(0,peak-baseline))*.7}
}
