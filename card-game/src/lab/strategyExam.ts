import {observe} from '../ai/simulator.ts'
import {plan} from '../ai/tactics.ts'
import {advance,maxCommands} from './positions.ts'
import {describe} from './series.ts'
import {scenarios,startScenario} from './strategyCases.ts'
import {judge} from './strategyJudge.ts'

export function examine(s:typeof scenarios[number],budget:96|512){
  const game=startScenario(s),turns:string[]=[]
  let peak=0,count=0
  const solved=judge(game,s.group==='Комбинации',g=>{
    const moves:string[]=[]
    while(!g.arena.closed){
      const line=plan(observe(g),budget,g.secrets.count(g.arena.enemyHero)>0)
      peak=Math.max(peak,line.visited)
      const move=line.steps[0]
      if(!move)break
      if(moves.length>=maxCommands)throw Error('Превышен лимит команд')
      moves.push(describe(g,move,true))
      advance(g,move)
      count++
    }
    turns.push(moves.join(' · ')||'Пропуск')
  })
  return {title:s.title,group:s.group,solved,turns,count,peak}
}

export type StrategyResult=ReturnType<typeof examine>
export function* strategyExam(budget:96|512){
  for(const s of scenarios)yield examine(s,budget)
}
