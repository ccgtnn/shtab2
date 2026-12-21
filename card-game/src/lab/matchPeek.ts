import type {Match} from '../arena/match.ts'
import {levels,peekTurn} from '../ai/peek.ts'
import {shuffleSource} from '../release/duelDecks.ts'

type Peek={percent:number,memory:boolean}
export type Peeks=[Peek,Peek]

export function experiment(mode:string,peeks?:Peeks){
  if(mode!=='match'||!peeks?.some(p=>p.percent))return
  if(peeks.length!==2||peeks.some(p=>!levels.includes(p.percent)))throw Error('Недопустимый уровень подсмотра')
  return peeks
}

// Settings follow the participants. Independent streams follow the physical
// seats so changing an opponent's setting cannot consume our random draws.
export function matchView(pair:{seat:number,seed:number},peeks:Peeks){
  const views=[0,1].map(seat=>{
    const {percent,memory}=peeks[seat===pair.seat?0:1]
    const draw=shuffleSource(String(pair.seed+1000000000+seat*500000000))!
    return peekTurn(percent,draw,memory,seat)
  })
  return (g:Match)=>views[g.duel!.active.seat](g)
}
