import {adjustment,features,type Model,type Sample} from '../ai/model.ts'
import {observe,type Action} from '../ai/simulator.ts'
import {plan} from '../ai/tactics.ts'
import {alternativesFor} from './decisions.ts'
import {advance,maxCommands,maxTurns,positionAt,restore,type Position} from './positions.ts'
import {eligible} from './training.ts'

type Outcome={record:Position,samples:(Sample&{seat:number})[]}
type Fork={index:number,seat:number,move:Action,x:number[],y:number[]}
export function preference(x:number[],y:number[],actual:number,alternative:number){
  if(actual===alternative)return
  return actual>alternative?{preferred:x,other:y}:{preferred:y,other:x}
}

// Only the referee restores a private deal. Alternatives and both feature
// vectors come from a masked position before the outcome is inspected.
function* candidates(record:Position,seat?:number){
  const g=restore(positionAt(record,0))
  const turns=[new Map<number,Fork>(),new Map<number,Fork>()]
  for(const [index,move] of record.moves.entries()){
    const {turn,active}=g.duel!,side=active.seat
    if(move&&(seat===undefined||side===seat)&&!turns[side].has(turn)&&!g.secrets.count(g.arena.enemyHero)){
      const fork=alternativesFor(observe(g),move)
      if(fork){
        const path=record.decks[side]
        const x=features(fork.chosen,path),y=features(fork.other,path)
        if(x.some((v,i)=>v!==y[i]))turns[side].set(turn,{index,seat:side,move:fork.replacement,x,y})
      }
    }
    advance(g,move)
    yield
  }
  // Sample the middle of each third, at most once per turn.
  return turns.flatMap(map=>{
    const list=[...map.values()]
    return list.length<=3?list:[1,3,5].map(n=>list[Math.floor(n*list.length/6)])
  })
}

export function* rollouts({record,samples}:Outcome,bots:(Model|null)[],budget:number,seat?:number){
  const stats={checked:0,changed:0,improved:0}
  if(!eligible(record.seed)||!samples.length||samples.length!==record.moves.length)return stats
  const scores=record.decks.map((path,i)=>adjustment(bots[i],path))
  const forks=yield* candidates(record,seat)
  for(const f of forks){
    const prefix=positionAt(record,f.index)
    const g=restore(prefix),d=g.duel!,a=g.arena
    let count=f.index-prefix.moves.lastIndexOf(null)
    advance(g,f.move)
    while(!a.closed&&d.turn<=maxTurns&&count<maxCommands){
      yield
      const choice=plan(observe(g),budget,g.secrets.count(a.enemyHero)>0,scores[d.active.seat])
      const move=choice.steps[0]??null
      advance(g,move)
      count=move?count+1:0
    }
    if(!a.closed)continue
    stats.checked++
    const winner=a.shown[a.ownHero]?d.active.seat:a.shown[a.enemyHero]?d.rival.seat:-1
    const score=winner<0?.5:Number(winner===f.seat)
    const sample=samples[f.index]
    const label=preference(f.x,f.y,sample.y,score)
    if(label){
      sample.pair=label
      sample.corrected=score>sample.y
      stats.changed++
      if(sample.corrected)stats.improved++
    }
  }
  return stats
}
