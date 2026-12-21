import {observe} from './simulator.ts'
import type {Match} from '../arena/match.ts'

export const levels=[0,10,20,25,30,40,50]
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296

// Keep physical hand IDs only. A removed or replaced card cannot reveal its successor.
export function peekTurn(percent:number,draw=random,memory=false,seat=1){
  let duel:Match['duel'],turn=-1
  const ids=new Set<number>()
  return (g:Match)=>{
    const d=g.duel!
    if(!percent||!levels.includes(percent)||d.active.seat!==seat)return observe(g)
    if(duel!==d||turn!==d.turn){
      if(!memory||duel!==d)ids.clear()
      duel=d
      turn=d.turn
      const pool=d.rival.hand.cards.map(x=>x.id)
      for(const id of ids)if(!pool.includes(id))ids.delete(id)
      const units=pool.length*percent
      const count=Math.floor(units/100)+Number(units%100>0&&draw()<units%100/100)
      for(let i=0;i<count;i++)ids.add(pool.splice(Math.floor(draw()*pool.length),1)[0])
    }
    return observe(g,ids)
  }
}
