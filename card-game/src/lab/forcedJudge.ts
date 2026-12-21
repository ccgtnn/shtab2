import {actions,observe,type Action} from '../ai/simulator.ts'
import type {Match} from '../arena/match.ts'
import {advance,maxCommands} from './positions.ts'
import {describe} from './series.ts'
import {startScenario} from './strategyCases.ts'
import type {cases} from './forcedCases.ts'

type Decide=(view:Match,turn:0|1,index:number)=>Action|undefined
// Play the opening once. Rebuild each reply from legal commands, never from
// a masked search copy. Only the policy sees the masked position.
export function verifyWin(s:typeof cases[number],decide:Decide){
  const opening:Action[]=[],initial=startScenario(s)
  const own=initial.arena.ownHero,enemy=initial.arena.enemyHero
  const won=(g:Match)=>g.arena.shown[own]>0&&g.arena.shown[enemy]===0
  function play(g:Match,turn:0|1){
    const moves:string[]=[]
    while(!g.arena.closed){
      if(moves.length>=maxCommands)throw Error('Слишком длинный ход')
      const move=decide(observe(g),turn,moves.length)
      if(!move)break
      moves.push(describe(g,move,true))
      if(!turn)opening.push(move)
      advance(g,move)
    }
    return moves.join(' · ')||'Пропуск'
  }
  const first=play(initial,0)
  if(initial.arena.closed)return {solved:won(initial),replies:0,turns:[first]}
  let replies=0,solved=true,longest=-1
  let turns=[first]
  function visit(reply:Action[]){
    if(++replies>500)throw Error('Слишком много ответов')
    const g=startScenario(s)
    for(const move of opening)advance(g,move)
    advance(g,null)
    const moves:string[]=[]
    for(const move of reply){
      moves.push(describe(g,move,true))
      advance(g,move)
    }
    const next=g.arena.closed?[]:actions(g)
    if(!g.arena.closed)advance(g,null)
    const last=g.arena.closed?'Партия завершена':play(g,1)
    if(solved&&(!won(g)||reply.length>longest)){
      longest=reply.length
      turns=[first,moves.join(' · ')||'Пропуск',last]
    }
    if(!won(g))solved=false
    for(const move of next)visit([...reply,move])
  }
  visit([])
  return {solved,replies,turns}
}
