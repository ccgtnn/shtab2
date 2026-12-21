import type {Entry,League} from '../ai/archive.ts'
import {profiles,scheduled} from './schedule.ts'

// Circle method: keep the first player fixed and rotate all others.
export function rounds(code:number){
  const order=profiles.map((_,i)=>i)
  let seed=200000000+code
  return Array.from({length:order.length-1},()=>{
    const round=order.slice(0,order.length/2).map((a,i)=>({a,b:order[order.length-1-i],seed:seed++}))
    order.splice(1,0,order.pop()!)
    return round
  })
}

type Play=(pair:ReturnType<typeof scheduled>,first:Entry|undefined,second:Entry|undefined,n:number)=>Promise<number>
export async function league(code:number,budget:number,models:(Entry|undefined)[],play:Play,update:(result:League)=>void){
  const players=profiles.map(({id:path},i)=>({path,id:models[i]?.id}))
  const result:League={code,budget,players,matches:[]}
  for(const round of rounds(code)){
    for(const match of round){
      const {a,b,seed}=match
      const scores:number[]=[]
      for(const seat of [0,1]){
        const pair=scheduled(seat,seed,a,b,true)
        const winner=await play(pair,models[pair.first],models[pair.second],result.matches.length*2+seat)
        scores.push(winner<0?.5:Number(winner===seat))
      }
      result.matches.push({...match,scores})
    }
    update(result)
  }
  return result
}

export function standings(result:League){
  const rows=result.players.map(p=>({...p,w:0,d:0,l:0,first:0,second:0,points:0,rank:0}))
  for(const {a,b,scores} of result.matches){
    for(const [seat,x] of scores.entries()){
      for(const i of [a,b]){
        const row=rows[i],score=i===a?x:1-x
        row.points+=score
        row[(i===a?seat:1-seat)?'second':'first']+=score
        row[score===1?'w':score===0?'l':'d']++
      }
    }
  }
  rows.sort((a,b)=>b.points-a.points)
  rows.forEach((row,i)=>row.rank=i&&row.points===rows[i-1].points?rows[i-1].rank:i+1)
  return rows
}
